(async()=>{
 try{
  const response=await fetch('/api/bootstrap',{cache:'no-store'});if(!response.ok)throw Error('The school server is unavailable.');window.__initial=await response.json();
  window.__resources={'https://unpkg.com/react@18.3.1/umd/react.production.min.js':'/assets/2f1cad0a-77a9-446f-9ff0-5837ec592c05.js','https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js':'/assets/9f6c5e2a-ec04-45ea-9ce6-9766268ebf78.js'};
  const script=document.createElement('script');script.src='/assets/d4aa7578-3075-456b-bbc3-136170cebb92.js';document.head.appendChild(script);
 }catch(error){document.body.replaceChildren();const box=document.createElement('main');box.style.cssText='font:18px system-ui;max-width:600px;margin:80px auto;padding:24px';const title=document.createElement('h1');title.textContent='CAIS-OERS';const p=document.createElement('p');p.textContent=error.message+' Please reload this page or contact the registrar.';box.append(title,p);document.body.appendChild(box);}
})();
