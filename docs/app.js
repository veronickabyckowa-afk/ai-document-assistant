const $ = id=>document.getElementById(id);
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
async function api(path,options){
  const res=await demoFetch(path,options);
  const data=await res.json();
  if(!res.ok)throw new Error(typeof data.detail==="string"?data.detail:"Request failed: "+res.status);
  return data;
}
async function refresh(){
  const docs=await api("/api/documents");
  $("library").replaceChildren();
  if(!docs.length)$("library").append(el("p","No documents indexed.","muted"));
  for(const doc of docs){
    const row=el("div",undefined,"document");
    const button=el("button","Remove","secondary");
    button.addEventListener("click",async()=>{
      if(!confirm("Remove "+doc.filename+"?"))return;
      try{await api("/api/documents/"+doc.id,{method:"DELETE"});await refresh();$("libraryStatus").textContent="Document removed.";}
      catch(e){$("libraryStatus").textContent=e.message;}
    });
    row.append(el("strong",doc.filename),el("small",doc.chunks+" indexed passages"),button);
    $("library").append(row);
  }
}
async function libraryAction(button,action){
  button.disabled=true;$("libraryStatus").textContent="Indexing…";
  try{const item=await action();$("libraryStatus").textContent="Indexed "+item.chunks+" passages.";await refresh();}
  catch(e){$("libraryStatus").textContent=e.message;}
  finally{button.disabled=false;}
}
$("upload").addEventListener("submit",event=>{
  event.preventDefault();
  const data=new FormData();data.append("file",$("file").files[0]);
  libraryAction(event.submitter,()=>api("/api/documents",{method:"POST",body:data}));
});
$("demo").addEventListener("click",()=>libraryAction($("demo"),()=>api("/api/demo",{method:"POST"})));
$("ask").addEventListener("submit",async event=>{
  event.preventDefault();event.submitter.disabled=true;
  $("answerPanel").hidden=false;$("answer").textContent="Searching…";$("mode").textContent="";$("sources").replaceChildren();
  try{
    const result=await api("/api/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:$("question").value})});
    $("mode").textContent=({extractive:"Evidence excerpts",generated:"AI-generated · verify sources",no_evidence:"No evidence",provider_unavailable:"Provider unavailable · excerpts"})[result.mode]||result.mode;
    $("answer").textContent=result.answer;
    for(const [index,source] of result.sources.entries()){
      const card=el("article",undefined,"source");
      card.append(el("strong","["+(index+1)+"] "+source.filename),el("small",source.location+" · retrieval score "+source.score),el("p",source.text));
      $("sources").append(card);
    }
  }catch(e){$("answer").textContent=e.message;}
  finally{event.submitter.disabled=false;}
});
refresh().catch(e=>$("libraryStatus").textContent=e.message);
