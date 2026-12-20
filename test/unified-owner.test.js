'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'unified-'));
process.env.OWNER_EMAIL = 'Owner@example.org';
const db = require('../src/db');
const auth = require('../src/auth');
const { _upsertUser: link } = require('../src/googleAuth');
const access = require('../src/staffAccess');
const claims = { email:'owner@example.org', email_verified:true, sub:'verified-id' };
const request = token => ({ headers: { authorization: 'Bearer '+token } });

test('one verified Google subject across web and native apps, with no inherited sessions', () => {
  const account = db.users.insert({email:claims.email,role:'buyer',status:'active',pass:'old'});
  for (const app of ['shop','seller','seller_app','ship','admin','admin_app','warehouse','libya','ship_web']) {
    assert.throws(() => link({...claims,email_verified:'true'},app), /Verified/);
    const u = link(claims,app);
    assert.equal(u.id,account.id);
    assert.equal(u.pass,null);
    assert.throws(()=>auth.createSession(u),/Google/);
    const session = auth.createSession(u, claims.sub);
    const user = auth.authenticate(request(session.token));
    assert.equal(user.owner,true);
    assert.equal(auth.requireRole(user,'admin').user.role,'admin');
    assert.equal(auth.requireRole(user,'buyer').user.role,'buyer');
    assert.equal(require('../src/ship/quotes').enabledFor(user),true);
  }
  assert.throws(()=>link({...claims,sub:'different'},'shop'), /mismatch/);
  assert.throws(()=>link({...claims,email:'other@example.org'},'seller'), /mismatch/);
  assert.throws(()=>link({...claims,sub:'other',email:'other@example.org'},'admin_app'), /Owner/);
  assert.equal(auth.isOwner({role:'admin',email:claims.email,status:'active'}),false);
});
test('operator matrix is explicit and financial actions are independent', () => {
  assert.equal(access.sections.length,20);
  assert.deepEqual(access.sections.filter(s=>s.money).map(s=>s.index),[6,7,8,14,15,16,17]);
  assert.throws(()=>access.validate({owner:'manage'}));
  assert.throws(()=>access.validate({tasks:'admin'}));
  const employee = {role:'operator',access:access.validate({orders:'manage',tasks:'view'})};
  const check = (path,method='GET')=>access.delegates(employee,{pattern:'/api/admin/'+path,method});
  assert.equal(check('tasks'),true);
  assert.throws(()=>check('tasks','POST'),/access/);
  assert.throws(()=>check('orders/:id/cancel','POST'),/access/);
  assert.throws(()=>check('orders/:id/procure','POST'),/access/);
  assert.equal(check('team'),false);
});

test('owner edits are applied to an existing operator session and direct API calls', async t => {
  const {server} = require('../src/server');
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const owner=auth.createSession(link(claims,'admin_app'),claims.sub).token;
  const operator=db.users.insert({role:'operator',email:'employee@example.org',status:'active'});
  const staff=auth.createSession(operator).token;
  const call=(token,path,method='GET',body)=>fetch('http://127.0.0.1:'+server.address().port+path,{
    method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:body?JSON.stringify(body):undefined
  });
  const shop = require('../src/services/shop');
  const seller = db.sellers.insert({kyc:{state:'submitted',submitted_at:123}});
  const review = '/api/admin/sellers/'+seller.id+'/verification';
  assert.equal((await call(owner,review,'POST',{approve:true,submitted_at:122})).status,409);
  assert.equal(db.sellers.get(seller.id).kyc.state,'submitted');
  assert.equal((await call(staff,review)).status,403);
  const wallets = '/api/admin/wallets';
  for(let i=0;i<101;i++) shop.walletEntry(db.users.insert({role:'buyer'}).id,10,'Fixture');
  assert.equal((await call(staff,wallets)).status,403);
  assert.equal((await call(owner,wallets+'?offset=-1')).status,400);
  const first = await (await call(owner,wallets)).json();
  const next = await (await call(owner,wallets+'?offset=100')).json();
  assert.equal(first.length,100);
  assert.ok(next.length && !first.some(w=>w.id===next[0].id));
  const {id,balance,currency} = next[0];
  const adjust = () => call(owner,'/api/admin/wallet/'+id,'POST',{expectedBalance:balance,currency,amount:2,reason:'Fixture'});
  assert.equal((await adjust()).status,200);
  assert.equal((await adjust()).status,409);
  const employeePath='/api/admin/team/'+operator.id;
  const grant=(level)=>call(owner,employeePath,'PATCH',{status:'active',access:{tasks:level}});
  assert.equal((await call(owner,'/api/admin/access')).status,200);
  assert.equal((await call(owner,'/download/admin')).status,200);
  assert.equal((await call(owner,'/admin/libya/receiving')).status,200);
  assert.equal((await call(owner,'/api/seller/me')).status,200);
  assert.equal((await call(staff,employeePath,'PATCH',{status:'active',access:{tasks:'manage'}})).status,403);
  assert.equal((await call(staff,'/api/admin/tasks')).status,403);
  assert.equal((await grant('view')).status,200);
  assert.equal((await call(staff,'/api/admin/tasks')).status,200);
  assert.equal((await call(staff,'/api/admin/tasks','POST',{title:'Restricted'})).status,403);
  assert.equal((await grant('manage')).status,200);
  assert.equal((await call(staff,'/api/admin/tasks','POST',{title:'Test'})).status,200);
  assert.equal((await grant('none')).status,200);
  assert.equal((await call(staff,'/api/admin/tasks')).status,403);
  assert.equal((await call(staff,'/api/admin/team')).status,403);
});

test('ambiguous owner records, stale sessions and unverified claims fail closed', () => {
  const account=link(claims,'shop');
  const stale='old-browser-session';
  db.sessions.insert({token_hash:require('node:crypto').createHash('sha256').update(stale).digest('hex'),
    user_id:account.id,expires_at:Date.now()+60000});
  assert.equal(auth.authenticate(request(stale)),null);
  assert.throws(()=>auth.login(claims.email,'invalid','seller'), /Google/);
  assert.throws(()=>link({...claims,email_verified:false},'admin_app'), /Verified/);
  assert.throws(()=>link({...claims,sub:undefined},'admin_app'), /subject/);
  db.users.insert({email:claims.email,role:'seller',status:'active'});
  assert.throws(()=>link(claims,'admin_app'), /Ambiguous/);
});

test('supplier payment SLA uses earliest actionable deadline and ignores unverified dates', () => {
  const { paymentSla } = require('../src/services/admin');
  const now = 1800000000000;
  const sub = hours => ({status:'WAIT_BUYER_PAY',pay_deadline:now+hours*3600000});
  const sla = (...sub_orders) => paymentSla({status:'procuring',sub_orders},now);
  assert.equal(sla(sub(6)), 'on_track');
  assert.equal(sla(sub(9),sub(1)), 'at_risk');
  assert.equal(sla(sub(0)), 'breached');
  assert.equal(sla({...sub(0),status:'PAID'},{...sub(0),pay_deadline:123}), null);
  assert.equal(paymentSla({status:'cancelled',sub_orders:[sub(-1)]},now), null);
});
