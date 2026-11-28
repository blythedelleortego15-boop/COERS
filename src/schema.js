// UI-facing projections are composed by repository.js; only source attributes are stored.
export const tables = {
 school_years:{label:'VARCHAR(40) NOT NULL UNIQUE',is_active:'TINYINT NOT NULL DEFAULT 0',is_open:'TINYINT NOT NULL DEFAULT 0'},
 grade_levels:{code:'VARCHAR(4) NOT NULL UNIQUE',name:'VARCHAR(30) NOT NULL',is_shs:'TINYINT NOT NULL'},
 tracks:{name:'VARCHAR(120) NOT NULL UNIQUE'},
 strands:{track_id:'INT NOT NULL REFERENCES tracks(id)',name:'VARCHAR(120) NOT NULL UNIQUE'},
 sections:{school_year_id:'INT NOT NULL REFERENCES school_years(id)',grade_level_id:'INT NOT NULL REFERENCES grade_levels(id)',name:'VARCHAR(100) NOT NULL',capacity:'INT NOT NULL',adviser:'VARCHAR(150)',room:'VARCHAR(100)',session:'VARCHAR(40)',strand_id:'INT REFERENCES strands(id)'},
 document_types:{code:'VARCHAR(20) NOT NULL UNIQUE',name:'VARCHAR(150) NOT NULL',frequency:'VARCHAR(20) NOT NULL',note:'VARCHAR(250)',applies:'VARCHAR(30) NOT NULL'},
 users:{email:'VARCHAR(190) NOT NULL UNIQUE',pw:'VARCHAR(255) NOT NULL',role:"ENUM('student','admin') NOT NULL",status:"ENUM('active','disabled') NOT NULL",must_change_password:'TINYINT NOT NULL DEFAULT 0',created_at:'VARCHAR(30) NOT NULL',last_login:'VARCHAR(30)'},
 staff:{user_id:'INT NOT NULL UNIQUE REFERENCES users(id)',full_name:'VARCHAR(150) NOT NULL',position:'VARCHAR(120)',department:'VARCHAR(120)'},
 learners:{user_id:'INT NOT NULL UNIQUE REFERENCES users(id)',lrn:'VARCHAR(12) UNIQUE',psa_no:'VARCHAR(100)',last_name:'VARCHAR(100)',first_name:'VARCHAR(100)',middle_name:'VARCHAR(100)',ext_name:'VARCHAR(20)',birthdate:'VARCHAR(10)',sex:'VARCHAR(10)',mother_tongue:'VARCHAR(100)',religion:'VARCHAR(100)'},
 addresses:{learner_id:'INT NOT NULL REFERENCES learners(id)',type:"ENUM('current','permanent') NOT NULL",house_no:'VARCHAR(100)',street:'VARCHAR(200)',barangay:'VARCHAR(100)',municipality:'VARCHAR(100)',province:'VARCHAR(100)',zip:'VARCHAR(20)',country:'VARCHAR(100)',same_as_permanent:'TINYINT NOT NULL DEFAULT 0'},
 parent_guardians:{learner_id:'INT NOT NULL REFERENCES learners(id)',relation:"ENUM('father','mother','guardian') NOT NULL",name:'VARCHAR(200) NOT NULL',contact:'VARCHAR(30)',relationship:'VARCHAR(100)'},
 learner_characteristics:{learner_id:'INT NOT NULL UNIQUE REFERENCES learners(id)',is_lwd:'TINYINT NOT NULL',disability_type:'VARCHAR(200)',is_ip:'TINYINT NOT NULL',ip_community:'VARCHAR(150)',is_4ps:'TINYINT NOT NULL',household_id:'VARCHAR(100)'},
 enrollments:{learner_id:'INT NOT NULL REFERENCES learners(id)',school_year_id:'INT NOT NULL REFERENCES school_years(id)',grade_level_id:'INT REFERENCES grade_levels(id)',enrollment_type:'VARCHAR(40)',tracking_no:'VARCHAR(50) UNIQUE',status:"ENUM('DRAFT','PENDING','UNDER_REVIEW','INCOMPLETE','APPROVED','ENROLLED','REJECTED') NOT NULL",current_step:'INT NOT NULL DEFAULT 0',contact_number:'VARCHAR(30)',submitted_at:'VARCHAR(30)',decided_at:'VARCHAR(30)',section_id:'INT REFERENCES sections(id)',declared:'TINYINT NOT NULL DEFAULT 0',consent:'TINYINT NOT NULL DEFAULT 0',privacy:'TINYINT NOT NULL DEFAULT 0',signature:'VARCHAR(200)',created_at:'VARCHAR(30)',updated_at:'VARCHAR(30)'},
 previous_school_records:{enrollment_id:'INT NOT NULL UNIQUE REFERENCES enrollments(id)',last_grade:'VARCHAR(30)',last_sy:'VARCHAR(40)',last_school:'VARCHAR(250)',school_id:'VARCHAR(30)'},
 shs_preferences:{enrollment_id:'INT NOT NULL UNIQUE REFERENCES enrollments(id)',semester:'VARCHAR(30)',strand_id:'INT REFERENCES strands(id)'},
 learning_modalities:{enrollment_id:'INT NOT NULL UNIQUE REFERENCES enrollments(id)',modality:'VARCHAR(100)'},
 documents:{enrollment_id:'INT NOT NULL REFERENCES enrollments(id)',document_type_id:'INT NOT NULL REFERENCES document_types(id)',original_name:'VARCHAR(255)',stored_name:'VARCHAR(100) NOT NULL UNIQUE',mime:'VARCHAR(60)',size:'INT NOT NULL',uploaded_at:'VARCHAR(30)',verified:'TINYINT NOT NULL DEFAULT 0',verified_by:'INT REFERENCES users(id)',verified_at:'VARCHAR(30)',remarks:'VARCHAR(1000)'},
 status_logs:{enrollment_id:'INT NOT NULL REFERENCES enrollments(id)',from_status:'VARCHAR(30)',to_status:'VARCHAR(30)',changed_by:'INT NOT NULL REFERENCES users(id)',changed_at:'VARCHAR(30)',comment:'VARCHAR(2000)'},
 notifications:{user_id:'INT NOT NULL REFERENCES users(id)',enrollment_id:'INT REFERENCES enrollments(id)',title:'VARCHAR(200)',message:'TEXT',created_at:'VARCHAR(30)',read_at:'VARCHAR(30)'},
 announcements:{title:'VARCHAR(200) NOT NULL',body:'TEXT NOT NULL',posted_at:'VARCHAR(30)',posted_by:'INT NOT NULL REFERENCES users(id)',active:'TINYINT NOT NULL DEFAULT 1'},
 audit_logs:{user_id:'INT REFERENCES users(id)',action:'VARCHAR(100) NOT NULL',entity:'VARCHAR(60)',entity_id:'INT',details:'TEXT',at:'VARCHAR(30)'},
 qr_codes:{enrollment_id:'INT NOT NULL UNIQUE REFERENCES enrollments(id)',token:'VARCHAR(64) NOT NULL UNIQUE',issued_at:'VARCHAR(30)'},
 media:{stored_name:'VARCHAR(100) NOT NULL UNIQUE',original_name:'VARCHAR(255)',mime:'VARCHAR(40)',width:'INT',height:'INT',size:'INT',uploaded_at:'VARCHAR(30)'},
 campus_events:{title:'VARCHAR(200) NOT NULL',description:'TEXT',event_date:'VARCHAR(10)',start_time:'VARCHAR(8)',end_time:'VARCHAR(8)',location:'VARCHAR(200)',image_id:'INT REFERENCES media(id)',status:"ENUM('published','draft') NOT NULL",created_by:'INT NOT NULL REFERENCES users(id)',created_at:'VARCHAR(30)',updated_at:'VARCHAR(30)'},

 appearance:{slot:'VARCHAR(30) NOT NULL UNIQUE',media_id:'INT REFERENCES media(id)'}
};
export const unique = {sections:['school_year_id,name,grade_level_id'],addresses:['learner_id,type'],parent_guardians:['learner_id,relation'],enrollments:['learner_id,school_year_id'],documents:['enrollment_id,document_type_id']};
export function schemaSQL(){
 let sql=`CREATE TABLE IF NOT EXISTS schema_migrations (version INT PRIMARY KEY, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);\nCREATE TABLE IF NOT EXISTS write_lock (id INT PRIMARY KEY);\nINSERT IGNORE INTO write_lock VALUES (1);\nCREATE TABLE IF NOT EXISTS id_counters (name VARCHAR(20) PRIMARY KEY, last_id INT NOT NULL);\n`;
 for(const [name,fields] of Object.entries(tables)){
  const fk=[]; const defs=Object.entries(fields).map(([k,v])=>{const m=v.match(/ REFERENCES (\w+)\(id\)/);if(m){fk.push(`FOREIGN KEY (\`${k}\`) REFERENCES \`${m[1]}\`(id)`);v=v.replace(m[0],'');}return `\`${k}\` ${v}`;});
  sql+=`CREATE TABLE IF NOT EXISTS \`${name}\` (id INT PRIMARY KEY, ${defs.concat(fk,(unique[name]||[]).map(x=>`UNIQUE (${x})`)).join(',\n')}) ENGINE=InnoDB;\n`;
 }
 return sql+`CREATE TABLE IF NOT EXISTS sessions (token_hash CHAR(64) PRIMARY KEY, user_id INT NOT NULL, csrf CHAR(64) NOT NULL, expires_at BIGINT NOT NULL, INDEX(user_id), FOREIGN KEY(user_id) REFERENCES users(id));\nCREATE TABLE IF NOT EXISTS password_reset_tokens (token_hash CHAR(64) PRIMARY KEY, user_id INT NOT NULL, expires_at BIGINT NOT NULL, INDEX(user_id), INDEX(expires_at), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB;\nINSERT IGNORE INTO schema_migrations(version) VALUES(1);\n`;
}
