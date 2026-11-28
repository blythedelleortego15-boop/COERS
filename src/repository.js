import mysql from 'mysql2/promise';
import {tables} from './schema.js';
import {config} from './config.js';
export const pool=mysql.createPool(config.db);
const seq={school_years:'sy',grade_levels:'gl',tracks:'tr',strands:'sd',sections:'sec',document_types:'dt',users:'u',staff:'st',learners:'l',addresses:'ad',parent_guardians:'pg',learner_characteristics:'lc',enrollments:'en',previous_school_records:'ps',shs_preferences:'sp',learning_modalities:'lm',documents:'dc',status_logs:'sl',notifications:'nt',announcements:'an',audit_logs:'al',qr_codes:'qr',campus_events:'ev',media:'md',appearance:'ap'};
export async function load(c){
 const db={_seq:{}};
 for(const t of Object.keys(tables)){[db[t]]=await c.query(`SELECT * FROM \`${t}\` ORDER BY id`);db._seq[seq[t]]=Math.max(0,...db[t].map(x=>x.id));}
 const [counters]=await c.query('SELECT name,last_id FROM id_counters');for(const x of counters)db._seq[x.name]=Math.max(db._seq[x.name]||0,x.last_id);
 const email=id=>db.users.find(u=>u.id===id)?.email||'system';
 for(const l of db.learners){const d=new Date(l.birthdate);let a=new Date().getUTCFullYear()-d.getUTCFullYear();if(new Date().toISOString().slice(5,10)<String(l.birthdate).slice(5))a--;l.age=Number.isFinite(a)?String(a):'';}
 for(const u of db.users)u.lrn=db.learners.find(l=>l.user_id===u.id)?.lrn||null;
 for(const e of db.enrollments)e.with_lrn=db.learners.find(l=>l.id===e.learner_id)?.lrn?1:0;
 for(const s of db.shs_preferences)s.track_id=db.strands.find(x=>x.id===s.strand_id)?.track_id||null;
 for(const d of db.documents){d.learner_id=db.enrollments.find(e=>e.id===d.enrollment_id)?.learner_id;d.verified_by=d.verified_by?email(d.verified_by):null;d.data=d.mime?.startsWith('image/')?'/api/documents/'+d.id+'/file':null;}
 for(const l of db.status_logs)l.changed_by=email(l.changed_by);
 for(const a of db.audit_logs)a.actor=email(a.user_id);
 for(const a of db.announcements)a.posted_by=email(a.posted_by);
 const media=id=>{const m=db.media.find(x=>x.id===id);return m?{...m,data:'/media/'+m.id}:null;};
 for(const e of db.campus_events){e.image=media(e.image_id);e.created_by=email(e.created_by);}
 db.dashboard_settings={background:media(db.appearance.find(x=>x.slot==='dashboard')?.media_id),landingBackground:media(db.appearance.find(x=>x.slot==='landing')?.media_id)};
 // A single current address is stored when the permanent address is identical.
 for(const a of [...db.addresses])if(a.type==='current'&&a.same_as_permanent)db.addresses.push({...a,id:-a.id,type:'permanent'});
 return db;
}
function storageRow(t,row,db){
 const r={id:row.id};for(const k of Object.keys(tables[t]))r[k]=row[k]===undefined?null:row[k];
 const userId=value=>typeof value==='number'?value:db.users.find(u=>u.email===value)?.id||null;
 if(t==='documents')r.verified_by=userId(row.verified_by);
 if(t==='status_logs')r.changed_by=userId(row.changed_by);
 if(t==='announcements')r.posted_by=userId(row.posted_by)||db.users.find(u=>u.role==='admin')?.id;
 if(t==='campus_events')r.created_by=userId(row.created_by);
 return r;
}
export async function save(c,before,db){
 for(const [name,last]of Object.entries(db._seq))if(last>(before._seq[name]||0))await c.execute('INSERT INTO id_counters(name,last_id) VALUES(?,?) ON DUPLICATE KEY UPDATE last_id=GREATEST(last_id,VALUES(last_id))',[name,last]);
 // Reverse-order deletes preserve foreign keys; source records are never accepted from clients.
 for(const t of Object.keys(tables).reverse()){
  const nowIds=new Set(db[t].filter(x=>x.id>0&&!(t==='addresses'&&x.type==='permanent'&&db.addresses.some(a=>a.learner_id===x.learner_id&&a.type==='current'&&a.same_as_permanent))).map(x=>x.id));
  for(const old of before[t])if(old.id>0&&!nowIds.has(old.id))await c.execute(`DELETE FROM \`${t}\` WHERE id=?`,[old.id]);
 }
 for(const t of Object.keys(tables))for(const row of db[t]){
  if(row.id<1||(t==='addresses'&&row.type==='permanent'&&db.addresses.some(a=>a.learner_id===row.learner_id&&a.type==='current'&&a.same_as_permanent)))continue;
  const r=storageRow(t,row,db),old=before[t].find(x=>x.id===row.id);
  if(old&&JSON.stringify(storageRow(t,old,before))===JSON.stringify(r))continue;
  const keys=Object.keys(r),values=keys.map(k=>r[k]);
  if(old)await c.execute(`UPDATE \`${t}\` SET ${keys.slice(1).map(k=>'`'+k+'`=?').join(',')} WHERE id=?`,[...values.slice(1),r.id]);
  else await c.execute(`INSERT INTO \`${t}\` (${keys.map(k=>'`'+k+'`').join(',')}) VALUES (${keys.map(()=>'?').join(',')})`,values);
 }
}
export async function transaction(fn,afterSave){const c=await pool.getConnection();try{await c.beginTransaction();await c.query('SELECT id FROM write_lock WHERE id=1 FOR UPDATE');const db=await load(c);const before=structuredClone(db);const result=await fn(db,c);await save(c,before,db);if(afterSave)await afterSave(result,c);await c.commit();return result;}catch(e){await c.rollback();throw e;}finally{c.release();}}
export function publicState(db,user){
 const out=structuredClone(db);delete out.media;delete out.appearance;
 const empty=['users','staff','learners','addresses','parent_guardians','learner_characteristics','enrollments','previous_school_records','shs_preferences','learning_modalities','documents','status_logs','notifications','audit_logs','qr_codes'];
 if(!user){for(const t of empty)out[t]=[];out.sections=[];out.campus_events=out.campus_events.filter(e=>e.status==='published');out.announcements=out.announcements.filter(a=>a.active);}
 else if(user.role!=='admin'){
  const lids=new Set(out.learners.filter(l=>l.user_id===user.id).map(l=>l.id)),eids=new Set(out.enrollments.filter(e=>lids.has(e.learner_id)).map(e=>e.id));
  out.users=out.users.filter(u=>u.id===user.id);out.staff=[];out.learners=out.learners.filter(l=>lids.has(l.id));
  for(const t of ['addresses','parent_guardians','learner_characteristics'])out[t]=out[t].filter(x=>lids.has(x.learner_id));
  out.enrollments=out.enrollments.filter(e=>eids.has(e.id));
  for(const t of ['previous_school_records','shs_preferences','learning_modalities','documents','status_logs','qr_codes'])out[t]=out[t].filter(x=>eids.has(x.enrollment_id));
  out.notifications=out.notifications.filter(n=>n.user_id===user.id);out.audit_logs=[];
  out.campus_events=out.campus_events.filter(e=>e.status==='published');out.announcements=out.announcements.filter(a=>a.active);
 }
 for(const u of out.users)delete u.pw;out._seq={};
 return out;
}
