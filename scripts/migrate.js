import {pool,transaction} from '../src/repository.js';
import {schemaSQL} from '../src/schema.js';
const c=await pool.getConnection();try{for(const sql of schemaSQL().split(';').map(x=>x.trim()).filter(Boolean))await c.query(sql);}finally{c.release();}
await transaction(db=>{
 const now=new Date().toISOString();
 if(!db.school_years.length)db.school_years.push({id:1,label:'SY 2026–2027',is_active:1,is_open:0});
 if(!db.grade_levels.length)[7,8,9,10,11,12].forEach((g,i)=>db.grade_levels.push({id:i+1,code:String(g),name:'Grade '+g,is_shs:g>=11?1:0}));
 if(!db.tracks.length)db.tracks.push({id:1,name:'Academic'},{id:2,name:'Technical-Vocational-Livelihood'});
 if(!db.strands.length)[['STEM',1],['HUMSS',1],['GAS',1],['Home Economics',2]].forEach(([name,track_id],i)=>db.strands.push({id:i+1,name,track_id}));
 if(!db.document_types.length)[['PSA','PSA Birth Certificate','one_time','Submitted once — reused after verification','all'],['SF9','Report Card (SF9)','annual','Required every school year','all'],['GMC','Certificate of Good Moral Character','annual','Required every school year','all'],['ID2X2','2x2 ID Photo','one_time','Submitted once — reused after verification','all'],['SF10','Form 137 / Permanent Record','one_time','Transferees and returning learners','transferee']].forEach(([code,name,frequency,note,applies],i)=>db.document_types.push({id:i+1,code,name,frequency,note,applies}));
});console.log('Schema and reference data are ready. Enrollment starts CLOSED.');await pool.end();
