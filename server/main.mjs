import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {GET,POST} from './workspace.mjs';

const assets=new Map();
for(const [path,file,type] of [['/','index.html','text/html'],['/app.js','app.js','text/javascript'],['/app.css','app.css','text/css']]){
  assets.set(path,{type,body:readFileSync(new URL('../public/'+file,import.meta.url))});
}
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/workspace'){
      if(req.method!=='GET'&&req.method!=='POST'){res.writeHead(405,{Allow:'GET, POST'}).end();return}
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>2*1024*1024){res.writeHead(413).end();return}chunks.push(chunk)}
      const request=new Request(url,{method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(chunks):undefined});
      const response=await (req.method==='POST'?POST(request):GET(request));
      res.writeHead(response.status,Object.fromEntries(response.headers)).end(await response.text());
      return;
    }
    const asset=assets.get(url.pathname);
    if(!asset||req.method!=='GET'){res.writeHead(404).end();return}
    res.writeHead(200,{'Content-Type':asset.type+'; charset=utf-8','Cache-Control':'no-cache'}).end(asset.body);
  }catch(error){console.error(error);res.writeHead(500).end('Request failed')}
});
server.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log('Test workspace listening on port',server.address().port));
process.on('SIGTERM',()=>server.close());
