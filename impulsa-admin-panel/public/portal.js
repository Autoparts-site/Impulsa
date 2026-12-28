const form=document.getElementById("portalForm");const notice=document.getElementById("portalNotice");
form.addEventListener("submit",async event=>{
  event.preventDefault();notice.hidden=true;notice.className="portal-notice";
  const button=form.querySelector("button[type=submit]");button.disabled=true;button.textContent="Enviando...";
  const data=Object.fromEntries(new FormData(form).entries());
  try{
    const response=await fetch("/api/portal-signup",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(data)});
    const result=await response.json().catch(()=>({error:"Resposta inválida do servidor."}));
    if(!response.ok)throw new Error(result.error||"Não foi possível enviar sua solicitação.");
    notice.textContent=result.message||"Cadastro iniciado. Confira seu e-mail para confirmar o endereço.";notice.classList.add("success");notice.hidden=false;form.reset();form.querySelector("button[type=submit]").textContent="Solicitação enviada";
  }catch(error){notice.textContent=error.message;notice.classList.add("failure");notice.hidden=false;button.disabled=false;button.textContent="Enviar solicitação"}
});
