import {zipSync,strToU8} from 'fflate';
import PDFDocument from 'pdfkit';
import {requireThat as ok} from './security.js';
export const columns={tracking:'Tracking No.',lrn:'LRN',name:'Learner Name',grade:'Grade Level',type:'Learner Type',strand:'Track / Strand',section:'Section',barangay:'Barangay',submitted:'Date Submitted',status:'Status'};
export const safeCell=v=>/^[\s]*[=+@-]/.test(String(v??''))?"'"+v:String(v??'');
export function report(db,filter={}){
 const keys=filter.cols?Object.keys(columns).filter(k=>filter.cols[k]):Object.keys(columns);ok(keys.length,400,'Select at least one report column.');
 const rows=db.enrollments.filter(e=>e.status!=='DRAFT'&&(!filter.grade||filter.grade==='ALL'||String(e.grade_level_id)===String(filter.grade))&&(!filter.status||filter.status==='ALL'||e.status===filter.status)).map(e=>{
 const l=db.learners.find(x=>x.id===e.learner_id),sec=db.sections.find(s=>s.id===e.section_id),sp=db.shs_preferences.find(x=>x.enrollment_id===e.id);return {tracking:e.tracking_no||'',lrn:l.lrn||'',name:[l.last_name,l.first_name,l.middle_name,l.ext_name].filter(Boolean).join(', '),grade:db.grade_levels.find(g=>g.id===e.grade_level_id)?.name||'',type:e.enrollment_type,strand:db.strands.find(s=>s.id===sp?.strand_id)?.name||'',section:sec?.name||'',barangay:db.addresses.find(a=>a.learner_id===l.id&&a.type==='current')?.barangay||'',submitted:e.submitted_at?.slice(0,10)||'',status:e.status,school_year:db.school_years.find(y=>y.id===e.school_year_id)?.label||''};});return {keys,rows};
}
export async function sendReport(res,db,format,filter){
 const {keys,rows}=report(db,filter);let fields=keys.map(k=>[k,columns[k]]);
 if(format==='lis')fields=[['lrn','LRN'],['name','LEARNER_NAME'],['grade','GRADE_LEVEL'],['section','SECTION'],['strand','TRACK_STRAND'],['type','LEARNER_TYPE'],['status','ENROLLMENT_STATUS'],['barangay','BARANGAY'],['school_year','SCHOOL_YEAR']];
 const base=(format==='lis'?'LIS_PREPARATION_':'CAIS_ENROLLMENT_')+new Date().toISOString().slice(0,10);
 if(format==='csv'||format==='lis'){const esc=v=>'"'+safeCell(v).replaceAll('"','""')+'"';res.attachment(base+'.csv').type('text/csv').send('\uFEFF'+[fields.map(x=>esc(x[1])).join(','),...rows.map(r=>fields.map(x=>esc(r[x[0]])).join(','))].join('\r\n'));return;}
 if(format==='xlsx'){
  const xml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
  const data=[fields.map(x=>x[1]),...rows.map(r=>fields.map(([k])=>r[k]))];
  const sheet='<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+fields.map(([k],i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(k==='name'?35:22)+'" customWidth="1"/>').join('')+'</cols><sheetData>'+data.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>';
  const files={
   '[Content_Types].xml':'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
   '_rels/.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
   'xl/workbook.xml':'<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Enrollment" sheetId="1" r:id="rId1"/></sheets></workbook>',
   'xl/_rels/workbook.xml.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
   'xl/worksheets/sheet1.xml':sheet
  };
  const bytes=zipSync(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,strToU8(v)])));res.attachment(base+'.xlsx').type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').send(Buffer.from(bytes));return;
 }
 ok(format==='pdf',400,'Unsupported report format.');const doc=new PDFDocument({size:'A4',layout:'landscape',margin:28});res.attachment(base+'.pdf').type('application/pdf');doc.pipe(res);doc.fontSize(16).text('CAIS-OERS Enrollment Report');doc.fontSize(9).text(`${rows.length} records · ${new Date().toISOString()}`).moveDown();
 const width=(doc.page.width-56)/fields.length;const header=()=>{const y=doc.y;fields.forEach((x,i)=>doc.font('Helvetica-Bold').fontSize(7).text(x[1],28+i*width,y,{width:width-5,height:30}));doc.y=y+32;};header();
 for(const r of rows){doc.font('Helvetica').fontSize(7);const rowHeight=Math.max(24,...fields.map(([k])=>doc.heightOfString(String(r[k]??''),{width:width-5})))+8;if(doc.y+rowHeight>doc.page.height-28){doc.addPage();header();}const y=doc.y;fields.forEach(([k],i)=>doc.font('Helvetica').fontSize(7).text(String(r[k]??''),28+i*width,y,{width:width-5}));doc.y=y+rowHeight;}doc.end();
}
