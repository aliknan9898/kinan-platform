'use strict';
const sharp = require('sharp');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {logoMapping} = require('../design/KINAN_DESIGN_TOKENS.json');
async function build() {
  for (const [file,logo] of Object.entries(logoMapping)) {
    const source = fs.readFileSync('design/originals/'+file);
    if (createHash('sha256').update(source).digest('hex') !== logo.sha256) throw Error(file);
    const png = await sharp(source).png().toBuffer();
    if (!(await sharp(png).raw().toBuffer()).equals(await sharp(source).raw().toBuffer())) throw Error('Pixel mismatch');
    fs.writeFileSync('public/assets/'+file,png);
  }
  for(const root of ['admin/android/app/src/main/res','admin/ios/Runner/Assets.xcassets/AppIcon.appiconset']) {
    for(const f of fs.readdirSync(root,{recursive:true}).filter(x=>/ic_launcher\.png$|Icon-App-.*\.png$/.test(x))){
      const path = root+'/'+f;
      const {width,height} = await sharp(path).metadata();
      await sharp('design/originals/logo-admin.png').resize(width,height).png().toFile(path);
    }
  }
}
build().catch(e=>{ console.error(e.message);process.exitCode=1; });
