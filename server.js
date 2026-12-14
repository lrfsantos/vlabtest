'use strict';
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname);
const MIME={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
http.createServer((req,res)=>{
 let p=decodeURIComponent((req.url||'/').split('?')[0]);
 if(p==='/')p='/index.html';
 const file=path.resolve(ROOT,'.'+p);
 if(file!==ROOT&&!file.startsWith(ROOT+path.sep)){res.writeHead(403);return res.end('403')}
 fs.readFile(file,(err,data)=>{
  if(err){res.writeHead(404,{'Content-Type':'text/plain'});return res.end('404')}
  res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream'});
  res.end(data);
 });
}).listen(8370,'127.0.0.1',()=>console.log('http://localhost:8370'));
