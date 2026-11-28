// Static demo: local document parsing and BM25 retrieval, no API credentials.
let docs=[], nextId=1;
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});}
function chunk(text){const words=text.trim().split(/\s+/).filter(Boolean), out=[];for(let i=0;i<words.length;i+=115){out.push(words.slice(i,i+150).join(" "));if(i+150>=words.length)break;}return out;}
function save(filename,parts){
  const passages=parts.flatMap(([location,text])=>chunk(text).map(text=>({location,text})));
  if(!passages.length)throw Error("No readable text found.");
  if(docs.length>=20)throw Error("Demo library limit: 20 documents.");
  if(passages.length>500)throw Error("Document too large for demo.");
  const item={id:nextId++,filename,passages};docs.push(item);return {id:item.id,filename,chunks:passages.length};
}
async function extract(file){
  if(!file||!file.size||file.size>8*1024*1024)throw Error("Choose a nonempty file under 8 MB.");
  const ext=file.name.split(".").pop().toLowerCase();
  if(ext==="txt")return [["Text",await file.text()]];
  if(ext==="pdf"){
    const lib=await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
    lib.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
    const pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
    try{if(pdf.numPages>100)throw Error("PDF limit: 100 pages.");const parts=[];for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);const content=await page.getTextContent();parts.push(["Page "+i,content.items.map(x=>x.str||"").join(" ")]);}return parts;}finally{await pdf.destroy();}
  }
  if(ext==="docx"){
    const lib=await import("https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js");
    const archive=lib.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>f.name==="word/document.xml"&&f.originalSize<=4000000});
    if(!archive["word/document.xml"])throw Error("Cannot read DOCX document.");
    const xml=new DOMParser().parseFromString(lib.strFromU8(archive["word/document.xml"]),"application/xml");
    const ns="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const paragraphs=[...xml.getElementsByTagNameNS(ns,"p")].map(p=>[...p.getElementsByTagNameNS(ns,"t")].map(t=>t.textContent).join(""));
    const parts=[];for(let i=0;i<paragraphs.length;i+=8)parts.push(["Paragraphs "+(i+1)+"–"+Math.min(i+8,paragraphs.length),paragraphs.slice(i,i+8).join("\n")]);return parts;
  }
  throw Error("Supported formats: PDF, DOCX and TXT.");
}
function tokens(s){return s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];}
function rank(q){
  const all=docs.flatMap(d=>d.passages.map(p=>({...p,filename:d.filename}))), query=[...new Set(tokens(q))];
  const counts=all.map(p=>{const ts=tokens(p.text),m=new Map();for(const t of ts)m.set(t,(m.get(t)||0)+1);return {m,len:ts.length};});
  const avg=counts.reduce((s,c)=>s+c.len,0)/Math.max(1,counts.length)||1;
  const idf=new Map(query.map(t=>{const df=counts.filter(c=>c.m.has(t)).length;return [t,Math.log(1+(all.length-df+.5)/(df+.5))];}));
  return all.map((p,i)=>{const c=counts[i];let score=0;for(const t of query){const f=c.m.get(t)||0;if(f)score+=idf.get(t)*f*2.5/(f+1.5*(.25+.75*c.len/avg));}return {...p,score:Math.round(score*10000)/10000};}).filter(p=>p.score>0).sort((a,b)=>b.score-a.score).slice(0,5);
}
async function demoFetch(path,options={}){
  try{
    if(path==="/api/documents"&&options.method==="POST"){const f=options.body.get("file");return reply(save(f.name,await extract(f)),201);}
    if(path==="/api/documents")return reply(docs.map(d=>({id:d.id,filename:d.filename,chunks:d.passages.length})).reverse());
    if(path.startsWith("/api/documents/")&&options.method==="DELETE"){const id=Number(path.split("/").pop());docs=docs.filter(d=>d.id!==id);return reply({deleted:id});}
    if(path==="/api/demo")return reply(save("Sample project handbook.txt",[["Section 1 — Delivery","The pilot project runs for six weeks. The first milestone is a working prototype due in week two. The project lead reviews deliverables every Friday."],["Section 2 — Security","Access to customer records requires written approval. Personal data must not be copied into external tools."],["Section 3 — Budget","The pilot budget is 12,000 euros, including 8,000 euros for development and 4,000 euros for testing and operations."]]),201);
    if(path==="/api/ask"){const q=JSON.parse(options.body).question,sources=rank(q);return reply({mode:sources.length?"extractive":"no_evidence",answer:sources.length?sources.map((p,i)=>"["+(i+1)+"] "+p.text).join("\n\n"):"No matching evidence was found. Try a more specific question.",sources});}
    return reply({detail:"Unknown route"},404);
  }catch(e){return reply({detail:e.message||"Unable to process file."},422);}
}
