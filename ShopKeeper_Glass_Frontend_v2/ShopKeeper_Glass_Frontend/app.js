/* ShopKeeper Glass Spine frontend
   API base defaults to http://127.0.0.1:8000.
   Adjust API_BASE below if your FastAPI server uses another address.
*/
const API_BASE = "http://127.0.0.1:8000";
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const state = { page:"dashboard", products:[], categories:[], sales:[], dashboard:{}, bill:[], owner:null, modal:null };
const money = n => Number.isFinite(Number(n)) ? new Intl.NumberFormat(undefined,{style:"currency",currency:"PKR",maximumFractionDigits:2}).format(Number(n)) : "—";
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pick = (obj, keys, fallback="") => { for(const k of keys){ if(obj && obj[k] !== undefined && obj[k] !== null) return obj[k]; } return fallback; };
function notify(message, type="success"){ const el=document.createElement("div"); el.className=`toast ${type}`; el.textContent=message; $("#toastRegion").append(el); setTimeout(()=>el.remove(),3600); }
function normalizeArray(data){
  if(Array.isArray(data)) return data;
  if(!data || typeof data!=="object") return [];
  for(const k of ["data","items","results","products","categories","sales","records"]){ if(Array.isArray(data[k])) return data[k]; }
  if(data.data && typeof data.data==="object") return normalizeArray(data.data);
  return [];
}
function unwrap(data){ if(data && typeof data==="object" && "data" in data && data.data && typeof data.data==="object") return data.data; return data || {}; }
async function api(path, options={}){
  const opts={...options,headers:{"Content-Type":"application/json",...(options.headers||{})}};
  let response;
  try{ response=await fetch(`${API_BASE}${path}`,opts); }
  catch(e){ throw new Error(`Cannot reach API at ${API_BASE}. Start FastAPI and check API_BASE in app.js.`); }
  const raw=await response.text(); let data={};
  try{data=raw?JSON.parse(raw):{};}catch{data={message:raw};}
  if(!response.ok){ const detail=pick(data,["message","detail","error"],`Request failed (${response.status})`); throw new Error(typeof detail==="string"?detail:JSON.stringify(detail)); }
  if(data && data.status && String(data.status).toLowerCase()==="error") throw new Error(data.message || "The API returned an error.");
  return data;
}
const get = path => api(path);
const send = (path, method, body) => api(path,{method,body:JSON.stringify(body)});
function idOf(x){return pick(x,["_id","id","product_id","category_id","sale_id"],"");}
function productName(x){return pick(x,["product_name","name","title"],"Unnamed product");}
function categoryName(x){return pick(x,["category_name","name"],"Uncategorized");}
function productPrice(x){return Number(pick(x,["product_price","price","unit_price"],0))||0;}
function productStock(x){return Number(pick(x,["product_stock","stock","quantity"],0))||0;}
function saleTotal(x){return Number(pick(x,["total_amount","sale_total","total","grand_total","amount"],0))||0;}
function saleCustomer(x){return pick(x,["customer_name","customer","name"],"Walk-in customer");}
function saleItems(x){return pick(x,["items","bill","products","sale_items"],[]);}
function saleDate(x){const d=pick(x,["created_at","sale_date","date","timestamp"],""); if(!d)return "—"; const dt=new Date(d); return Number.isNaN(+dt) ? String(d) : dt.toLocaleDateString();}

function showAuth(mode="login"){
  $("#authView").classList.remove("hidden"); $("#appView").classList.add("hidden");
  const login=mode==="login"; $("#loginForm").classList.toggle("hidden",!login); $("#signupForm").classList.toggle("hidden",login);
  $("#authTitle").textContent=login?"Welcome back":"Create your workspace"; $("#authSubtitle").textContent=login?"Sign in to continue to your workspace.":"Set up your owner account to get started.";
  $("#authSwitch").innerHTML=login?'New to ShopKeeper? <button type="button" id="showSignup">Create an account</button>':'Already have an account? <button type="button" id="showLogin">Sign in</button>';
  $("#showSignup")?.addEventListener("click",()=>showAuth("signup")); $("#showLogin")?.addEventListener("click",()=>showAuth("login"));
}
function enterApp(owner){
  state.owner=owner||{}; $("#authView").classList.add("hidden"); $("#appView").classList.remove("hidden");
  const name=pick(state.owner,["admin_name","name","owner_name"],"Store owner"); $("#profileName").textContent=name; $("#avatarInitial").textContent=name.trim().charAt(0).toUpperCase()||"O";
  navigate("dashboard"); refreshAll();
}
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{const res=unwrap(await send("/Admin/Login","POST",{admin_email:f.get("admin_email"),admin_password:f.get("admin_password")}));const owner=pick(res,["admin","owner","user"],{admin_name:f.get("admin_email").split("@")[0]});sessionStorage.setItem("shopkeeperOwner",JSON.stringify(owner));enterApp(owner);notify("Welcome back.");}catch(err){notify(err.message,"error");}});
$("#signupForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await send("/Admin/Signup","POST",{admin_name:f.get("admin_name"),admin_email:f.get("admin_email"),admin_password:f.get("admin_password")});notify("Account created. Sign in to continue.");showAuth("login");$("#loginForm [name=admin_email]").value=f.get("admin_email");}catch(err){notify(err.message,"error");}});
$("#logoutBtn").addEventListener("click",()=>{sessionStorage.removeItem("shopkeeperOwner");state.owner=null;showAuth("login");notify("Signed out.");});
function navigate(page){
  state.page=page; $$(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`)); $$(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  $("#breadcrumbPage").textContent=({dashboard:"Dashboard",products:"Products",categories:"Categories",sales:"Sales",billing:"New bill"})[page]||page;
  $("#sidebar").classList.remove("open"); if(page==="billing")renderBill(); if(page==="products")renderProducts(); if(page==="categories")renderCategories(); if(page==="sales")renderSales();
}
$$(".nav-link").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
$$("[data-go]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.go)));
$("#menuToggle").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
async function refreshAll(){
  await Promise.allSettled([loadDashboard(),loadProducts(),loadCategories(),loadSales()]);
}
$("#refreshBtn").addEventListener("click",refreshAll); $("#dashboardRefresh").addEventListener("click",refreshAll);
async function loadDashboard(){
  try{state.dashboard=unwrap(await get("/Dashboard/summary"));renderDashboard();}catch(e){notify(`Dashboard: ${e.message}`,"error");}
}
async function loadProducts(){
  try{state.products=normalizeArray(await get("/Products/getall"));renderProducts();renderDashboard();}
  catch(e){$("#productsBody").innerHTML=`<tr><td colspan="6" class="empty-cell">${esc(e.message)}</td></tr>`;}
}
async function loadCategories(){
  try{state.categories=normalizeArray(await get("/Categories/getall"));renderCategories();fillCategoryFilters();renderProducts();}
  catch(e){$("#categoriesGrid").innerHTML=`<div class="panel glass-panel empty-state">${esc(e.message)}</div>`;}
}
async function loadSales(){
  try{state.sales=normalizeArray(await get("/Sales/getall"));renderSales();renderDashboard();}
  catch(e){$("#salesBody").innerHTML=`<tr><td colspan="6" class="empty-cell">${esc(e.message)}</td></tr>`;}
}
function summaryValue(keys,fallback){return pick(state.dashboard,keys,fallback);}
function renderDashboard(){
  const d=state.dashboard, low=state.products.filter(p=>productStock(p)<=Number(pick(p,["product_low_stock_limit","low_stock_limit"],5)));
  const totalProducts=summaryValue(["total_products","products_count","product_count"],state.products.length);
  const inv=summaryValue(["total_stock_value","inventory_value","stock_value","total_inventory_value"],state.products.reduce((s,p)=>s+productPrice(p)*productStock(p),0));
  const lowCount=summaryValue(["low_stock_count","low_stock_products","low_stock"],low.length);
  const todaySales=summaryValue(["today_sales_count","today_sales","sales_today","total_sales_today"],"—");
  const revenue=summaryValue(["today_revenue","today_total","today_sales_revenue","revenue_today"],null);
  animateNumber($("#statProducts"),totalProducts); animateNumber($("#statValue"),inv===null?"—":money(inv)); animateNumber($("#statLow"),Array.isArray(lowCount)?lowCount.length:lowCount); $("#statSales").textContent=todaySales; animateNumber($("#statRevenue"),revenue===null?"—":money(revenue));
  const max=Math.max(1,...state.products.map(productStock));
  const bars=state.products.slice(0,9);
  $("#stockChart").innerHTML=bars.length?bars.map(p=>{const stock=productStock(p),limit=Number(pick(p,["product_low_stock_limit","low_stock_limit"],5));return `<div class="stock-column" title="${esc(productName(p))}: ${stock}"><div class="stock-bar ${stock<=limit?"low":""}" style="height:${Math.max(5,stock/max*112)}px;animation-delay:${bars.indexOf(p)*65}ms"></div><small>${esc(productName(p).slice(0,9))}</small></div>`}).join(""):`<div class="empty-state">Add products to see your stock overview.</div>`;
  const lowItems=low.slice(0,5); $("#lowStockList").innerHTML=lowItems.length?lowItems.map(p=>`<div class="compact-row"><div class="compact-product"><span class="product-mini-icon">!</span><div><b>${esc(productName(p))}</b><small>${esc(categoryName(p))}</small></div></div><span class="stock-count">${productStock(p)} left</span></div>`).join(""):`<div class="empty-state">You're all caught up. No low-stock products.</div>`;
  $("#recentSalesBody").innerHTML=state.sales.slice(0,5).map(s=>`<tr><td><strong>${esc(String(idOf(s)).slice(-8)||"Sale")}</strong></td><td>${esc(saleCustomer(s))}</td><td>${Array.isArray(saleItems(s))?saleItems(s).length:0}</td><td><strong>${money(saleTotal(s))}</strong></td><td><span class="pill good">Completed</span></td></tr>`).join("")||`<tr><td colspan="5" class="empty-cell">No sales records yet.</td></tr>`;
}
function fillCategoryFilters(){
  const sel=$("#productCategoryFilter"),old=sel.value; sel.innerHTML='<option value="">All categories</option>'+state.categories.map(c=>`<option value="${esc(categoryName(c))}">${esc(categoryName(c))}</option>`).join("");sel.value=old;
}
function renderProducts(){
  const q=($("#productSearch")?.value||"").toLowerCase(),cat=$("#productCategoryFilter")?.value||"",lowOnly=$("#stockFilter")?.value==="low";
  const list=state.products.filter(p=>productName(p).toLowerCase().includes(q)&&(!cat||categoryName(p)===cat)&&(!lowOnly||productStock(p)<=Number(pick(p,["product_low_stock_limit","low_stock_limit"],5))));
  $("#productCount").textContent=`${list.length} product${list.length===1?"":"s"} shown`;
  $("#productsBody").innerHTML=list.map(p=>{const stock=productStock(p),limit=Number(pick(p,["product_low_stock_limit","low_stock_limit"],5)),low=stock<=limit;return `<tr><td><div class="table-name"><span class="table-avatar">${esc(productName(p).charAt(0).toUpperCase())}</span><div><strong>${esc(productName(p))}</strong><div class="subtle">${esc(pick(p,["product_description"],""))}</div></div></div></td><td>${esc(categoryName(p))}</td><td>${money(productPrice(p))}</td><td><strong>${stock}</strong></td><td><span class="pill ${low?"low":"good"}">${low?"Low stock":"In stock"}</span></td><td><div class="row-actions"><button class="mini-btn" data-edit-product="${esc(idOf(p))}">Edit</button><button class="mini-btn" data-restock="${esc(idOf(p))}">Restock</button><button class="mini-btn danger" data-delete-product="${esc(idOf(p))}">Delete</button></div></td></tr>`}).join("")||`<tr><td colspan="6" class="empty-cell">No products match your filters.</td></tr>`;
  $$("[data-edit-product]").forEach(b=>b.onclick=()=>openProductModal(state.products.find(p=>String(idOf(p))===b.dataset.editProduct)));
  $$("[data-restock]").forEach(b=>b.onclick=()=>restockProduct(b.dataset.restock));
  $$("[data-delete-product]").forEach(b=>b.onclick=()=>deleteProduct(b.dataset.deleteProduct));
}
$("#productSearch").addEventListener("input",renderProducts); $("#productCategoryFilter").addEventListener("change",renderProducts); $("#stockFilter").addEventListener("change",renderProducts); $("#clearProductFilters").addEventListener("click",()=>{$("#productSearch").value="";$("#productCategoryFilter").value="";$("#stockFilter").value="";renderProducts();});
function renderCategories(){
  $("#categoriesGrid").innerHTML=state.categories.map(c=>{const name=categoryName(c),count=state.products.filter(p=>categoryName(p)===name).length;return `<article class="category-card glass-panel"><div class="category-symbol">◈</div><h3>${esc(name)}</h3><p>${esc(pick(c,["category_description","description"],"No description added."))}</p><div class="category-card-foot"><span>${count} product${count===1?"":"s"}</span><span class="row-actions"><button class="mini-btn" data-edit-category="${esc(idOf(c))}">Edit</button><button class="mini-btn danger" data-delete-category="${esc(idOf(c))}">Delete</button></span></div></article>`}).join("")||`<div class="panel glass-panel empty-state">No categories yet. Create your first category.</div>`;
  $$("[data-edit-category]").forEach(b=>b.onclick=()=>openCategoryModal(state.categories.find(c=>String(idOf(c))===b.dataset.editCategory)));
  $$("[data-delete-category]").forEach(b=>b.onclick=()=>deleteCategory(b.dataset.deleteCategory));
}
function renderSales(){
  const q=($("#salesSearch")?.value||"").toLowerCase(),list=state.sales.filter(s=>saleCustomer(s).toLowerCase().includes(q)||String(idOf(s)).toLowerCase().includes(q));
  $("#salesCount").textContent=`${list.length} transaction${list.length===1?"":"s"}`;
  $("#salesBody").innerHTML=list.map(s=>`<tr><td><strong>${esc(String(idOf(s)).slice(-10)||"Sale")}</strong></td><td>${esc(saleCustomer(s))}</td><td>${esc(saleDate(s))}</td><td>${Array.isArray(saleItems(s))?saleItems(s).reduce((n,i)=>n+Number(pick(i,["quantity","qty","product_qty"],1)),0):"—"} units</td><td><strong>${money(saleTotal(s))}</strong></td><td><button class="mini-btn danger" data-cancel-sale="${esc(idOf(s))}">Cancel sale</button></td></tr>`).join("")||`<tr><td colspan="6" class="empty-cell">No sales found.</td></tr>`;
  $$("[data-cancel-sale]").forEach(b=>b.onclick=()=>cancelSale(b.dataset.cancelSale));
}
$("#salesSearch").addEventListener("input",renderSales); $("#clearSalesSearch").addEventListener("click",()=>{$("#salesSearch").value="";renderSales();});

function openModal(title,eyebrow,fields,submitLabel,onSubmit){
  state.modal=onSubmit;$("#modalTitle").textContent=title;$("#modalEyebrow").textContent=eyebrow;$("#modalSubmit").textContent=submitLabel;$("#modalFields").innerHTML=fields;$("#modalBackdrop").classList.remove("hidden");
}
function closeModal(){ $("#modalBackdrop").classList.add("hidden");state.modal=null; }
$("#closeModal").onclick=closeModal;$("#cancelModal").onclick=closeModal;$("#modalBackdrop").addEventListener("click",e=>{if(e.target.id==="modalBackdrop")closeModal();});
$("#modalForm").addEventListener("submit",async e=>{e.preventDefault();if(!state.modal)return;const data=Object.fromEntries(new FormData(e.currentTarget).entries());try{await state.modal(data);closeModal();}catch(err){notify(err.message,"error");}});
function openProductModal(p=null){
  const edit=!!p,cats=state.categories.map(c=>categoryName(c));
  const fields=`<label>Product name<input name="product_name" required value="${esc(pick(p,["product_name"],""))}"></label><label>Category<select name="product_category" required>${cats.map(c=>`<option ${c===categoryName(p)?"selected":""} value="${esc(c)}">${esc(c)}</option>`).join("")}</select></label><label>Price (PKR)<input name="product_price" type="number" min="0.01" step="0.01" required value="${edit?productPrice(p):""}"></label><label>Stock quantity<input name="product_stock" type="number" min="0" step="1" required value="${edit?productStock(p):0}"></label><label>Low-stock alert limit<input name="product_low_stock_limit" type="number" min="0" step="1" value="${esc(pick(p,["product_low_stock_limit"],5))}"></label><label>Description<input name="product_description" value="${esc(pick(p,["product_description"],""))}" placeholder="Optional product details"></label>`;
  openModal(edit?"Edit product":"Add product","PRODUCT DETAILS",fields,edit?"Save product":"Create product",async d=>{const body={product_name:d.product_name,product_category:d.product_category,product_price:Number(d.product_price),product_stock:Number(d.product_stock),product_low_stock_limit:Number(d.product_low_stock_limit||5),product_description:d.product_description||null};await send(edit?`/Products/update/${encodeURIComponent(idOf(p))}`:"/Products/create",edit?"PUT":"POST",body);notify(edit?"Product updated.":"Product created.");await Promise.all([loadProducts(),loadDashboard()]);});
}
$("#addProductBtn").onclick=()=>{if(!state.categories.length){notify("Create a category before adding products.","error");return;}openProductModal();};
async function restockProduct(id){const qty=prompt("How many units would you like to add?");if(qty===null)return;const n=Number(qty);if(!Number.isInteger(n)||n<=0){notify("Enter a positive whole number.","error");return;}try{await send(`/Products/restock/${encodeURIComponent(id)}`,"PATCH",{restock_quantity:n});notify("Stock updated.");await loadProducts();}catch(e){notify(e.message,"error");}}
async function deleteProduct(id){if(!confirm("Delete this product? This action cannot be undone."))return;try{await api(`/Products/delete/${encodeURIComponent(id)}`,{method:"DELETE"});notify("Product deleted.");await loadProducts();}catch(e){notify(e.message,"error");}}
$("#addCategoryBtn").onclick=()=>openCategoryModal();
function openCategoryModal(c=null){
  const edit=!!c,fields=`<label>Category name<input name="category_name" required value="${esc(categoryName(c)==="Uncategorized"?"":categoryName(c))}"></label><label>Description<input name="category_description" value="${esc(pick(c,["category_description"],""))}" placeholder="Optional description"></label>`;
  openModal(edit?"Edit category":"Add category","CATEGORY DETAILS",fields,edit?"Save category":"Create category",async d=>{const body={category_name:d.category_name,category_description:d.category_description||null};await send(edit?`/Categories/update/${encodeURIComponent(idOf(c))}`:"/Categories/create",edit?"PUT":"POST",body);notify(edit?"Category updated.":"Category created.");await Promise.all([loadCategories(),loadProducts()]);});
}
async function deleteCategory(id){if(!confirm("Delete this category? The backend may prevent deletion if products still use it."))return;try{await api(`/Categories/delete/${encodeURIComponent(id)}`,{method:"DELETE"});notify("Category deleted.");await loadCategories();}catch(e){notify(e.message,"error");}}

function renderBill(){
  if(!state.bill.length)state.bill=[{product_id:"",quantity:1}];
  $("#billItems").innerHTML=state.bill.map((item,i)=>`<div class="bill-row"><select data-bill-product="${i}"><option value="">Choose a product…</option>${state.products.map(p=>`<option value="${esc(idOf(p))}" ${String(item.product_id)===String(idOf(p))?"selected":""}>${esc(productName(p))} · ${money(productPrice(p))}</option>`).join("")}</select><input data-bill-qty="${i}" type="number" min="1" step="1" value="${Number(item.quantity)||1}"><button class="remove-row" data-remove-row="${i}" title="Remove">×</button></div>`).join("");
  $$("[data-bill-product]").forEach(el=>el.onchange=()=>{state.bill[Number(el.dataset.billProduct)].product_id=el.value;updateBillSummary();});
  $$("[data-bill-qty]").forEach(el=>el.oninput=()=>{state.bill[Number(el.dataset.billQty)].quantity=Math.max(1,Number(el.value)||1);updateBillSummary();});
  $$("[data-remove-row]").forEach(el=>el.onclick=()=>{state.bill.splice(Number(el.dataset.removeRow),1);if(!state.bill.length)state.bill.push({product_id:"",quantity:1});renderBill();});
  updateBillSummary();
}
function updateBillSummary(){
  let units=0,total=0,unique=0;const seen=new Set();
  state.bill.forEach(i=>{const p=state.products.find(x=>String(idOf(x))===String(i.product_id));if(p){const q=Number(i.quantity)||0;units+=q;total+=q*productPrice(p);seen.add(i.product_id);}});
  unique=seen.size;$("#billUnique").textContent=unique;$("#billUnits").textContent=units;$("#billTotal").textContent=money(total);
}
$("#addBillRow").onclick=()=>{state.bill.push({product_id:"",quantity:1});renderBill();};
$("#completeSaleBtn").onclick=async()=>{
  const items=state.bill.filter(i=>i.product_id).map(i=>({product_id:i.product_id,quantity:Number(i.quantity)}));
  if(!items.length){notify("Add at least one product to the bill.","error");return;}
  if(items.some(i=>!Number.isInteger(i.quantity)||i.quantity<=0)){notify("Every quantity must be a positive whole number.","error");return;}
  try{await send("/Sales/create","POST",{customer_name:$("#customerName").value.trim()||null,items});notify("Sale completed and sent to the backend.");state.bill=[{product_id:"",quantity:1}];$("#customerName").value="";await Promise.all([loadProducts(),loadSales(),loadDashboard()]);navigate("sales");}catch(e){notify(e.message,"error");}
};
async function cancelSale(id){if(!confirm("Cancel this sale? Your backend should restore the sold stock."))return;try{await api(`/Sales/delete/${encodeURIComponent(id)}`,{method:"DELETE"});notify("Sale cancellation request completed.");await Promise.all([loadSales(),loadProducts(),loadDashboard()]);}catch(e){notify(e.message,"error");}}


// Small motion details: cursor light, count-up values, and animated chart bars.
(function motionEnhancements(){
  const glow=document.getElementById("cursorGlow");
  if(glow && window.matchMedia("(pointer:fine)").matches){
    window.addEventListener("pointermove",e=>{glow.style.left=e.clientX+"px";glow.style.top=e.clientY+"px";glow.style.opacity=".9";},{passive:true});
    document.addEventListener("pointerleave",()=>glow.style.opacity="0");
  }
})();
function animateNumber(el, targetText){
  if(!el)return;
  const raw=String(targetText);
  const numeric=Number(raw.replace(/[^0-9.-]/g,""));
  if(!Number.isFinite(numeric) || !raw.match(/[0-9]/)){el.textContent=raw;return;}
  const prefix=raw.match(/^[^0-9-]*/)?.[0]||"";
  const suffix=raw.match(/[^0-9.]*$/)?.[0]||"";
  const decimals=(raw.split(".")[1]||"").replace(/[^0-9]/g,"").length;
  const start=performance.now(),duration=850;
  function tick(now){
    const p=Math.min(1,(now-start)/duration),ease=1-Math.pow(1-p,3);
    const value=numeric*ease;
    el.textContent=prefix+value.toLocaleString(undefined,{minimumFractionDigits:decimals,maximumFractionDigits:decimals})+suffix;
    if(p<1)requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

(function init(){
  const saved=sessionStorage.getItem("shopkeeperOwner");
  if(saved){try{enterApp(JSON.parse(saved));}catch{showAuth("login");}}else showAuth("login");
})();
