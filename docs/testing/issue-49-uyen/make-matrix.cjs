const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8').trim()
const sha = 'bd5b78ae7b7787cb6b8057ff044834c1e3639c70'
const environment = 'Windows XAMPP; PHP 8.6.0; MariaDB 10.4.32; Chromium 161 / Playwright 1.66.1; 2027-01-02 +07:00'
const sources = {
  no40: ['tests/no35.cjs + tests/no40/*.cjs', 'docs/testing/issue-40-uyen/reconcile.sql + SQL trong tests/no40'],
  orders: ['tests/no35.cjs', 'SELECT orders/customers + PROCESSLIST trong tests/no35.cjs'],
  'integrated-sql05-fixed': ['tests/no50.cjs', 'database/tests/05_reconcile.sql + tests/no50/write.cjs'],
  report: ['tests/no47.cjs', 'docs/testing/issue-47-no14/reconcile.sql'],
  home: ['tests/no48.cjs + tests/no48-*.cjs', 'docs/testing/issue-48-home/reconcile.sql + SQL trong kịch bản'],
  'home-retest': ['tests/no48.cjs + tests/no48-session.cjs (66bbd20)', 'docs/testing/issue-48-home/reconcile.sql + SQL trong kịch bản'],
  profile: ['tests/no46.cjs', 'SQL trong tests/no46.cjs và tests/no46-matrix.cjs'],
  money: ['money.cjs + customers.cjs', 'snapshot.sql + database/tests/05_reconcile.sql'],
  gmail: ['Gmail ngoài ở T4; CI Integration tại bd5b78a', 'Trạng thái HTTP/SQL tại biên bản T4 và CI'],
  github: ['Issue/PR trên GitHub', 'Chờ nguồn của thành viên'],
}
const retest = {
  no40: 'no40.txt', orders: 'orders.txt', 'integrated-sql05-fixed': 'integrated.txt',
  report: 'report.txt', home: 'home.txt', 'home-retest': 'home.txt', money: 'money.txt',
}
const header = ['ID','KT','Issue/PR','Người kiểm / review','SHA mã','Môi trường','Dữ liệu','Bước Vue/API','Mong đợi','Thực tế','SQL','Bằng chứng','Trạng thái']
const rows = read('matrix-source.txt').split(/\r?\n/).filter(Boolean).map((line, index) => {
  const [kt, who, issue, source, marker, step, expected, spec] = line.split('|')
  const [script, sql] = sources[source]
  const file = source === 'gmail' ? '../issue-40-uyen/t4-3012.md' : retest[source] ? 'retest-pr83/' + retest[source] : source + '.txt'
  const log = fs.existsSync(path.join(__dirname, file)) ? read(file).split(/\r?\n/) : []
  const okay = log.find(text => marker === '@' ? text === 'finished exit=0' : marker !== '~' && text.includes(marker))
  const failure = log.find(text => /^FAIL |failed:|AssertionError|Error: expect/.test(text))
  const blocked = !okay && marker !== '~' && failure
  const status = okay ? 'Đạt' : blocked ? 'Bị chặn' : 'Chưa chạy'
  const person = who === 'D' ? 'Hưng (phần A), Uyên kiểm hộ thư ngoài / Vinh đối chiếu' : who === 'U' ? 'Uyên (chạy tự động local) / ' + (kt === 'KT-04' ? 'Uyên kiểm Vinh' : 'Hưng chờ kiểm') : 'Hưng / ' + (kt === 'KT-08' ? 'Uyên chờ đối chiếu' : 'Vinh')
  const actual = who === 'D' && okay ? 'Uyên nhận 2/2 thư Gmail ở T4; CI nội bộ 356/356 tại bd5b78a; chưa gửi lại Gmail trên SHA nền' : okay || (blocked ? failure : who === 'H' ? 'Có nguồn lịch sử hoặc kiểm độc lập; chờ Hưng xác nhận trên SHA nền #83' : 'Chưa có phép thử riêng đáp ứng tất cả điều kiện dòng này')
  const synthetic = source === 'money' ? 'Fixture U1/U2 khác ID/tiền/đơn; cùng KH00001' : 'Seed example.test và fixture tạo trong kịch bản'
  return ['U49-' + String(index + 1).padStart(2,'0'), kt, issue, person, who === 'D' ? '18cb892 (Gmail T4); ' + sha + ' (CI)' : who === 'U' ? sha : 'Chờ SHA của thành viên',
    who === 'D' ? 'Gmail ngoài T4; SMTP nội bộ CI' : who === 'U' ? environment : 'Chờ biên bản của thành viên', who === 'U' ? synthetic : 'Theo biên bản thành viên',
    step + ' [' + script + ']', expected + ' [' + spec + ']', actual, sql,
    who === 'H' || who === 'D' ? './pr83-review.md' : fs.existsSync(path.join(__dirname, file)) ? './' + file : 'Chờ nguồn', status]
})
fs.writeFileSync(path.join(__dirname,'cases.tsv'),[header,...rows].map(row => row.map(cell=>cell.replaceAll('\t',' / ')).join('\t')).join('\n')+'\n')
for (const kt of [...new Set(rows.map(r=>r[1])),'Uyên','Tổng']) {
  const group = rows.filter(r=>kt==='Tổng' || (kt==='Uyên' ? r[3].startsWith('Uyên') : r[1]===kt))
  console.log('| '+kt+' | '+group.filter(r=>r.at(-1)==='Đạt').length+'/'+group.length+' | '+
    ['Lỗi','Chưa chạy','Bị chặn'].map(status=>group.filter(r=>r.at(-1)===status).length).join(' | ')+' |')
}
