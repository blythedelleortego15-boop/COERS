import {Model} from './model.js';
import {HttpError,requireThat as ok,text,password,email,hashPassword,token} from './security.js';
export function modelFor(db,id,form={}){return new Model(db,id,form);}
export const editable=e=>!e||['DRAFT','INCOMPLETE'].includes(e.status);
export function validateForm(form){
 ok(form&&typeof form==='object'&&!Array.isArray(form),400,'Invalid enrollment form.');
 const limits={lrn:12,psa_no:100,last_name:100,first_name:100,middle_name:100,ext_name:20,birthdate:10,sex:10,age:3,mother_tongue:100,religion:100,disability_type:200,ip_community:150,household_id:100,signature:200,contact_number:30,last_school:250,school_id:30,last_grade:30,last_sy:40,semester:30,modality:100};
 for(const [k,v]of Object.entries(form)){
  ok(/^[a-z_]+$/.test(k)&&['string','boolean','number'].includes(typeof v),400,'Invalid form field.');
  const max=limits[k]||(/_name$/.test(k)?200:/_contact$/.test(k)?30:/_street$/.test(k)?200:/_zip$/.test(k)?20:100);
  if(typeof v==='string')ok(v.length<=max,400,'The '+k.replaceAll('_',' ')+' field is too long.');
  if(['is_lwd','is_ip','is_4ps','same_as_permanent','declared','consent','privacy'].includes(k))ok(typeof v==='boolean',400,'Invalid checkbox value.');
 }return form;
}
function audit(m,action,entity,id,details=''){m.audit(m.db(),action,entity,id,details);}
function found(list,id){const v=list.find(x=>x.id===Number(id));ok(v,404,'Record not found.');return v;}
function requireOpen(m){ok(m.activeSy()?.is_open,409,'Enrollment is closed for the active school year.');}
export async function action(db,user,name,p={}){
 const m=modelFor(db,user.id),now=m.now(),admin=user.role==='admin';
 const adminActions=['status','assign','verify','section-create','section-delete','event-save','event-toggle','event-delete','announcement-create','announcement-toggle','personnel-create','personnel-toggle','year-create','year-activate','year-toggle','appearance-remove'];
 if(adminActions.includes(name))ok(admin,403,'School personnel access is required.');
 else ok(['draft','submit','notifications-read','password-verify','password-change'].includes(name),404,'Unknown action.');
 if(user.must_change_password)ok(['password-verify','password-change'].includes(name),403,'Change your temporary password before continuing.');
 switch(name){
 case 'password-verify':{
  const {checkPassword}=await import('./security.js');ok(await checkPassword(String(p.current||''),user.pw),400,'Current password is incorrect.');return {verified:true};}
 case 'password-change':{
  const {checkPassword}=await import('./security.js');ok(await checkPassword(String(p.current||''),user.pw),400,'Current password is incorrect.');user.pw=await hashPassword(password(p.password));user.must_change_password=0;audit(m,'PASSWORD_CHANGED','users',user.id);return {revokeSessions:true};}
 case 'draft':case 'submit':{
  ok(!admin,403,'Only learner accounts may enroll.');requireOpen(m);ok(editable(m.myEnrollment()),409,'This application is locked. Ask the registrar for a revision.');
  m.state.form=validateForm(p.form);m.state.step=Number.isInteger(p.step)&&p.step>=0&&p.step<=3?p.step:0;
  const lrn=m.state.form.with_lrn==='With LRN'?String(m.state.form.lrn||'').trim():null;
  ok(!lrn||/^\d{12}$/.test(lrn),400,'LRN must contain exactly 12 digits.');ok(!lrn||!db.learners.some(l=>l.lrn===lrn&&l.user_id!==user.id),409,'This LRN is already registered.');
  if(m.state.form.grade_level)ok(db.grade_levels.some(g=>g.name===m.state.form.grade_level),400,'Invalid grade level.');
  const id=m.commit('DRAFT'),e=found(db.enrollments,id);
  // Remove no-longer-applicable subordinate data when a draft changes classification.
  if(!m.isShs())db.shs_preferences=db.shs_preferences.filter(s=>s.enrollment_id!==id);
  if(!m.needsPrev())db.previous_school_records=db.previous_school_records.filter(s=>s.enrollment_id!==id);
  if(name==='draft'){audit(m,'DRAFT_SAVED','enrollments',id);return {id};}
  const errors={};for(let step=0;step<4;step++)Object.assign(errors,m.validateStep(step));
  const f=m.state.form;
  for(const k of ['declared','consent','privacy'])if(f[k]!==true)errors[k]='This declaration is required.';
  if(!['With LRN','No LRN yet'].includes(f.with_lrn))errors.with_lrn='Select an LRN status.';
  if(!['Male','Female'].includes(f.sex))errors.sex='Choose a valid sex.';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(f.birthdate||'')||!Number.isFinite(new Date(f.birthdate).getTime())||new Date(f.birthdate).toISOString().slice(0,10)!==f.birthdate||new Date(f.birthdate)>new Date()||new Date(f.birthdate)<new Date('1900-01-01'))errors.birthdate='Enter a valid date of birth.';
  if(!['New','Continuing','Returning (Balik-Aral)','Transferee'].includes(f.enrollment_type))errors.enrollment_type='Choose a valid learner type.';
  if(!['father','mother','guardian'].some(r=>f[r+'_name']&&/^0\d{10}$/.test(String(f[r+'_contact']||'').replace(/[ -]/g,''))))errors.guardian_contact='Provide at least one parent or guardian with an 11-digit contact number.';
  if(m.isShs()){const strand=db.strands.find(s=>s.name===f.strand),track=db.tracks.find(t=>t.name===f.track);if(!strand||!track||strand.track_id!==track.id)errors.strand='Select a valid track and strand.';if(!['1st Semester','2nd Semester'].includes(f.semester))errors.semester='Choose a semester.';}
  if(Object.keys(errors).length)throw new HttpError(400,'Correct the required fields before submitting.',errors);
  const from=e.status;e.tracking_no||=`CAIS-${m.activeSy().label.replace(/[^0-9]/g,'').slice(0,4)}-${String(e.id).padStart(5,'0')}`;e.status='PENDING';e.submitted_at=now;e.updated_at=now;
  db.status_logs.push({id:m.nid(db,'sl'),enrollment_id:id,from_status:from,to_status:e.status,changed_by:user.email,changed_at:now,comment:'Submitted by learner/parent.'});m.notify(db,user.id,'Application submitted',`${e.tracking_no} is pending review.`,id);audit(m,'APPLICATION_SUBMITTED','enrollments',id);return {id};}
 case 'notifications-read':db.notifications.filter(n=>n.user_id===user.id).forEach(n=>n.read_at||=now);return {};
 case 'status':{
  const e=found(db.enrollments,p.id),to=text(p.to,30),comment=text(p.comment||'',2000);
  const allowed={PENDING:['UNDER_REVIEW','INCOMPLETE','APPROVED','REJECTED'],UNDER_REVIEW:['INCOMPLETE','APPROVED','REJECTED'],INCOMPLETE:['INCOMPLETE','APPROVED','REJECTED']};
  ok(allowed[e.status]?.includes(to),409,'This status transition is not allowed.');if(['INCOMPLETE','REJECTED'].includes(to))ok(comment.length>0,400,'A reason is required.');
  if(to==='APPROVED')ok(m.requiredDocs(e,e.learner_id).every(r=>r.ok),409,'Verify every required document before approval.');
  const from=e.status;e.status=to;e.updated_at=now;if(['APPROVED','REJECTED'].includes(to))e.decided_at=now;
  db.status_logs.push({id:m.nid(db,'sl'),enrollment_id:e.id,from_status:from,to_status:to,changed_by:user.email,changed_at:now,comment});
  const l=found(db.learners,e.learner_id);m.notify(db,l.user_id,'Application '+to,comment||'Your application status has changed.',e.id);audit(m,'STATUS_CHANGED','enrollments',e.id,from+' → '+to+' '+comment);return {};}
 case 'verify':{
  ok(typeof p.on==='boolean',400,'Invalid verification flag.');const d=found(db.documents,p.id),e=found(db.enrollments,d.enrollment_id);ok(['PENDING','UNDER_REVIEW','INCOMPLETE'].includes(e.status),409,'Document verification is locked after approval.');
  d.verified=p.on?1:0;d.verified_by=p.on?user.email:null;d.verified_at=p.on?now:null;audit(m,p.on?'DOCUMENT_VERIFIED':'DOCUMENT_UNVERIFIED','documents',d.id);return {};}
 case 'assign':{
  const e=found(db.enrollments,p.id),s=found(db.sections,p.sectionId);ok(e.status==='APPROVED',409,'Approve this application before assigning a section.');
  ok(s.school_year_id===e.school_year_id&&s.grade_level_id===e.grade_level_id,400,'Section must match the school year and grade.');const sp=db.shs_preferences.find(x=>x.enrollment_id===e.id);ok(!sp||s.strand_id===sp.strand_id,400,'Section strand must match the learner’s strand.');
  const count=db.enrollments.filter(x=>x.section_id===s.id).length;ok(count<s.capacity||p.overrideCapacity===true,409,'The section is full. Explicitly confirm a capacity override.');
  ok(m.requiredDocs(e,e.learner_id).every(r=>r.ok),409,'All requirements must be verified.');e.section_id=s.id;e.status='ENROLLED';e.updated_at=now;
  db.qr_codes.push({id:m.nid(db,'qr'),enrollment_id:e.id,token:token(),issued_at:now});db.status_logs.push({id:m.nid(db,'sl'),enrollment_id:e.id,from_status:'APPROVED',to_status:'ENROLLED',changed_by:user.email,changed_at:now,comment:'Assigned to '+s.name+(count>=s.capacity?' (capacity override)':'')});
  m.notify(db,found(db.learners,e.learner_id).user_id,'Enrollment complete','Your section is '+s.name+'. Your QR code is ready.',e.id);audit(m,'SECTION_ASSIGNED','enrollments',e.id,s.name+(count>=s.capacity?' CAPACITY OVERRIDE':''));return {};}
 case 'section-create':{
  const grade=found(db.grade_levels,p.grade),strand=p.strand?found(db.strands,p.strand):null;ok(grade.is_shs?!!strand:!strand,400,'Senior high sections require a strand; junior high sections do not.');const capacity=Number(p.capacity||40);ok(Number.isInteger(capacity)&&capacity>0&&capacity<=200,400,'Capacity must be between 1 and 200.');
  const name=text(p.name,100);ok(name,400,'Section name is required.');const id=m.nid(db,'sec');db.sections.push({id,school_year_id:m.activeSy().id,grade_level_id:grade.id,strand_id:strand?.id||null,name,capacity,adviser:text(p.adviser||'',150),room:text(p.room||'',100),session:''});audit(m,'SECTION_CREATED','sections',id,name);return {};}
 case 'section-delete':{const s=found(db.sections,p.id);ok(!db.enrollments.some(e=>e.section_id===s.id),409,'Assigned sections cannot be deleted.');db.sections=db.sections.filter(x=>x.id!==s.id);audit(m,'SECTION_DELETED','sections',s.id);return {};}
 case 'event-save':{
  const f=p.form;ok(f&&typeof f==='object',400,'Invalid event.');const title=text(f.title,200),location=text(f.location,200);ok(title&&location,400,'Title and venue are required.');ok(/^\d{4}-\d{2}-\d{2}$/.test(f.event_date)&&Number.isFinite(Date.parse(f.event_date)),400,'Enter an event date.');ok(/^([01]\d|2[0-3]):[0-5]\d$/.test(f.start_time)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(f.end_time)&&f.end_time>f.start_time,400,'Choose valid start and end times.');ok(['published','draft'].includes(f.status),400,'Invalid event status.');
  const image_id=f.image?.id?found(db.media,f.image.id).id:null;let e=p.id==='new'?null:found(db.campus_events,p.id);if(!e){e={id:m.nid(db,'ev'),created_by:user.email,created_at:now};db.campus_events.push(e);}Object.assign(e,{title,description:text(f.description||'',10000),event_date:f.event_date,start_time:f.start_time,end_time:f.end_time,location,status:f.status,image_id,image:null,updated_at:now});audit(m,'EVENT_SAVED','campus_events',e.id,title);return {};}
 case 'event-toggle':{const e=found(db.campus_events,p.id);e.status=e.status==='published'?'draft':'published';e.updated_at=now;audit(m,'EVENT_VISIBILITY_CHANGED','campus_events',e.id);return {};}
 case 'event-delete':{const e=found(db.campus_events,p.id);db.campus_events=db.campus_events.filter(x=>x.id!==e.id);audit(m,'EVENT_DELETED','campus_events',e.id);return {};}
 case 'announcement-create':{const title=text(p.title,200),body=text(p.body,10000);ok(title&&body,400,'Title and message are required.');const id=m.nid(db,'an');db.announcements.push({id,title,body,posted_by:user.email,posted_at:now,active:1});audit(m,'ANNOUNCEMENT_POSTED','announcements',id);return {};}
 case 'announcement-toggle':{const a=found(db.announcements,p.id);a.active=a.active?0:1;audit(m,'ANNOUNCEMENT_VISIBILITY_CHANGED','announcements',a.id);return {};}
 case 'personnel-create':{
  const name=text(p.name,150),mail=email(p.email);ok(name,400,'Name is required.');ok(!db.users.some(u=>u.email===mail),409,'Email already exists.');const id=m.nid(db,'u');db.users.push({id,email:mail,pw:await hashPassword(password(p.pw)),role:'admin',status:'active',must_change_password:1,created_at:now,last_login:null});db.staff.push({id:m.nid(db,'st'),user_id:id,full_name:name,position:text(p.position||'School Personnel',120),department:'Registrar’s Office'});audit(m,'PERSONNEL_CREATED','users',id);return {};}
 case 'personnel-toggle':{const u=found(db.users,p.id);ok(u.role==='admin'&&u.id!==user.id,400,'You cannot disable your own account.');u.status=u.status==='active'?'disabled':'active';audit(m,'PERSONNEL_STATUS_CHANGED','users',u.id,u.status);return {};}
 case 'year-create':{const label=text(p.label,40).replace('-','–');const match=label.match(/^SY (\d{4})–(\d{4})$/);ok(match&&Number(match[2])===Number(match[1])+1,400,'Use consecutive years, e.g. SY 2027–2028.');ok(!db.school_years.some(y=>y.label===label),409,'School year already exists.');const id=m.nid(db,'sy');db.school_years.push({id,label,is_active:0,is_open:0});audit(m,'SCHOOL_YEAR_CREATED','school_years',id,label);return {};}
 case 'year-activate':{const y=found(db.school_years,p.id);db.school_years.forEach(x=>x.is_active=x.id===y.id?1:0);audit(m,'SCHOOL_YEAR_ACTIVATED','school_years',y.id);return {};}
 case 'year-toggle':{const y=found(db.school_years,p.id);y.is_open=y.is_open?0:1;audit(m,'ENROLLMENT_PERIOD_CHANGED','school_years',y.id,y.is_open?'open':'closed');return {};}
 case 'appearance-remove':{ok(['landing','dashboard'].includes(p.slot),400,'Invalid image slot.');db.appearance=db.appearance.filter(x=>x.slot!==p.slot);audit(m,'BACKGROUND_REMOVED','appearance',null,p.slot);return {};}
 }
}
