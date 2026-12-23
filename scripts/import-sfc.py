"""Offline conversion only. Redirect stdout to a private file outside the repository."""
import json, re, sys
from decimal import Decimal
import openpyxl

book = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
sheet = book['Shipping Fee']
rows = list(sheet.values)
fees = book['Warehousing Fee']
countries = dict(zip('UK Germany France Spain Belgium Luxembourg Netherlands Austria Czech_Republic Slovakia Hungary Poland Italy Ireland Sweden Denmark Finland Bulgaria Estonia Greece Lithuania Latvia Portugal Romania Slovenia Croatia'.split(), 'GB DE FR ES BE LU NL AT CZ SK HU PL IT IE SE DK FI BG EE GR LT LV PT RO SI HR'.split()))

def number(pattern, text):
    return Decimal(re.search(pattern, text, re.I)[1])

def fen(value):
    amount = Decimal(str(value))*100
    if amount < 0 or amount != round(amount):
        raise ValueError('Invalid monetary precision')
    return int(amount)

def price(cell, pattern=r'([0-9.]+) RMB'):
    return fen(number(pattern, fees[cell].value))

card = dict(date=re.search(r'\d{4}-\d\d-\d\d', rows[2][1])[0], routes=[], fees=dict(
    cbmDay=price('D3'), first=price('D4'), extra=price('D4',r'units: ([0-9.]+)'),
    insuranceBps=int(number(r'([0-9.]+)%',fees['D5'].value)*100),
    wrap=price('E6'), label=price('D9'), hour=price('D10'),
    minimumMinutes=int(60*number(r'([0-9.]+) hour', fees['B10'].value)),
    pallet=price('D11'), carton=price('D11',r'([0-9.]+) RMB per carton')))
for index, row in enumerate(rows[5:],6):
    if not row[3]:
        continue
    note = row[20]
    rates = {int(number(r'([0-9.]+)\s*kg', rows[3][i])*1000):fen(row[i])
             for i in range(4,18,2) if row[i] is not None}
    card['routes'].append(dict(row=index,country=countries[row[1].replace(' ','_')],code=row[3],
        rates=rates,volume=row[18],terms=row[19],days=row[21],note=note,
        capUsdCents=fen(number(r'(\d+)\s*USD',note)),
        vatPercent=int(number(r'(\d+)%',note)) if '%' in note else None,
        eurCentsPerHs=fen(number(r'(\d+) EUR per HS',note)) if 'EUR' in note else 0))
json.dump(card,sys.stdout,indent=2)
