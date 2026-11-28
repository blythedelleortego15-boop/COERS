import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
dotenv.config({path:path.join(projectRoot,'.env'),quiet:true});
const key=process.env.FILE_ENCRYPTION_KEY||'';
if(!/^[0-9a-f]{64}$/i.test(key)) throw Error('FILE_ENCRYPTION_KEY must be 64 hexadecimal characters. Generate with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
const mailHost=process.env.SMTP_HOST||'',mailFrom=process.env.MAIL_FROM||'',mailUser=process.env.SMTP_USER||'',mailPassword=process.env.SMTP_PASSWORD||'',mailPort=Number(process.env.SMTP_PORT||587);
if(Boolean(mailHost)!==Boolean(mailFrom))throw Error('Configure both SMTP_HOST and MAIL_FROM to enable password reset email.');
if(Boolean(mailUser)!==Boolean(mailPassword))throw Error('Configure both SMTP_USER and SMTP_PASSWORD, or neither.');
if(!Number.isInteger(mailPort)||mailPort<1||mailPort>65535)throw Error('SMTP_PORT must be a valid TCP port.');
if(process.env.SMTP_SECURE&&!['true','false'].includes(process.env.SMTP_SECURE.toLowerCase()))throw Error('SMTP_SECURE must be true or false.');
const mailSecure=process.env.SMTP_SECURE?process.env.SMTP_SECURE==='true':mailPort===465;
const originValue=process.env.APP_ORIGIN||'http://localhost:3000';
let originUrl;
try{originUrl=new URL(originValue);}catch{throw Error('APP_ORIGIN must be a valid HTTP or HTTPS origin.');}
if(!['http:','https:'].includes(originUrl.protocol)||originUrl.username||originUrl.password||originUrl.pathname!=='/'||originUrl.search||originUrl.hash)throw Error('APP_ORIGIN must contain only a scheme, hostname and optional port.');
export const config={port:Number(process.env.PORT||3000),origin:originUrl.origin,production:process.env.NODE_ENV==='production',key:Buffer.from(key,'hex'),files:path.resolve(projectRoot,process.env.UPLOAD_DIR||'./storage'),mail:{enabled:!!mailHost,host:mailHost,port:mailPort,secure:mailSecure,user:mailUser,password:mailPassword,from:mailFrom},db:{host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER||'coers',password:process.env.DB_PASSWORD||'',database:process.env.DB_NAME||'coers',connectionLimit:8,timezone:'Z',supportBigNumbers:true}};
if(config.production&&!config.origin.startsWith('https://'))throw Error('APP_ORIGIN must use HTTPS in production');
