// Regression: a previous turn about a DIFFERENT file selection must not steer retrieval or history for the next question.
// Fixtures are generated in memory (rebuilt test, not the original 717f8a1 file).
const assert=require('assert'),D=require('../lib/docs'),C=require('../lib/chat'),ST=require('../lib/store');
const ExcelJS=require('exceljs'),{Document,Packer,Paragraph,HeadingLevel}=require('docx');
(async()=>{const env={DOC_SIGNING_SECRET:'test-only-signing-secret-0123456789abcdef',NODE_ENV:'test'};const store=ST.sealed(ST.memory(),env);
const wb=new ExcelJS.Workbook();const ws=wb.addWorksheet('Sales');ws.addRow(['Region','Revenue']);ws.addRow(['North',100]);ws.addRow(['South',250]);const xl=Buffer.from(await wb.xlsx.writeBuffer());
const doc=new Document({sections:[{children:[new Paragraph({text:'Contract Terms',heading:HeadingLevel.HEADING_1}),new Paragraph('Payment due in 30 days.'),new Paragraph({text:'Penalties',heading:HeadingLevel.HEADING_1}),new Paragraph('Late delivery penalty: 1% per week, capped at 10% of total contract value.')]}]});const dx=await Packer.toBuffer(doc);
const sales=(await D.ingest({uid:'u',name:'2-sales.xlsx',buf:xl,store,env})).file.id;
const con=(await D.ingest({uid:'u',name:'2-contract.docx',buf:dx,store,env})).file.id;
let seen=[];const pr={name:'mock',complete:async b=>{seen.push(b);return /planner/i.test(b.system)?'DONE':'Payment due in 30 days. [S1]'}};
const run=async(q,ids,chatId)=>{seen=[];const r=await C.run({uid:'u',b:{question:q,fileIds:ids,chatId},store,env,provider:pr,role:'viewer'});const last=seen[seen.length-1];return {r:r.body,msgs:last?last.messages:[],cites:(r.body.citations||[]).map(c=>c.cite.heading||c.cite.file)}};
const REV='What is the total revenue in 2-sales.xlsx? Show the rows used.';
const t1=await run(REV,[sales]);const b=await run('What is the payment term?',[con],t1.r.chatId);
assert.equal(b.msgs.length,1,'changed file: no earlier-turn messages sent to the model');
assert(!/revenue/i.test(JSON.stringify(b.msgs)),'changed file: nothing from the sales turn reaches the model');
const s1=await run('What is the payment term?',[con]);const s2=await run('and the late penalty?',[con],s1.r.chatId);
assert(s2.msgs.length>=3,'same file: prior turns still sent '+s2.msgs.length);
console.log('followup_scope ok')})().catch(e=>{console.error(e.stack||e.message);process.exit(1)});
