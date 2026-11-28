import {createInterface} from 'node:readline/promises';
import {stdin as input,stdout as output} from 'node:process';
import {pool,transaction} from '../src/repository.js';
import {hashPassword,email,password,text} from '../src/security.js';
import {Model} from '../src/model.js';
if(!input.isTTY||typeof input.setRawMode!=='function')throw Error('Admin setup needs an interactive terminal. In VS Code, choose Terminal > New Terminal and run npm run admin:create there.');

async function hidden(prompt){
 output.write(prompt);
 input.setRawMode(true);
 input.resume();
 return new Promise((resolve,reject)=>{
  let result='';
  function done(){
   input.off('data',onData);
   input.setRawMode(false);
   output.write('\n');
  }
  function onData(chunk){
   for(const ch of chunk.toString()){
    if(ch==='\r'||ch==='\n'){done();resolve(result);return;}
    if(ch==='\u0003'){done();reject(Error('Cancelled'));return;}
    if(ch==='\u007f'||ch==='\b'){
     const chars=Array.from(result);
     if(chars.length){chars.pop();result=chars.join('');output.write('\b \b');}
    }else if(ch>=' '){result+=ch;output.write('*');}
   }
  }
  input.on('data',onData);
 });
}

const rl=createInterface({input,output});
try{
 const mail=email(await rl.question('Administrator work email: '));
 const name=text(await rl.question('Full name: '),150);
 rl.close();
 const pw=password(await hidden('Password (12–128 characters; masked): '));
 const confirm=await hidden('Confirm password (masked): ');
 if(pw!==confirm)throw Error('Passwords do not match.');
 const hashed=await hashPassword(pw);
 await transaction(db=>{
  if(db.users.some(u=>u.email===mail))throw Error('This email already exists.');
  const m=new Model(db,0),id=m.nid(db,'u');
  db.users.push({id,email:mail,pw:hashed,role:'admin',status:'active',must_change_password:0,created_at:m.now(),last_login:null});
  db.staff.push({id:m.nid(db,'st'),user_id:id,full_name:name,position:'School Administrator',department:'Registrar’s Office'});
  m.state.session.userId=id;
  m.audit(db,'ADMIN_BOOTSTRAPPED','users',id);
 });
 console.log('Administrator created. Sign in at /admin/login.');
}finally{
 rl.close();
 await pool.end();
}
