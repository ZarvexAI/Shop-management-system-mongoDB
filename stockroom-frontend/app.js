// Stockroom frontend for the ShopKeeper FastAPI backend.
// Change API_BASE if your backend runs on a different host or port.
const API_BASE = "http://127.0.0.1:8000";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const state = { page:"dashboard", authMode:"login", admin:null, products:[], categories:[], sales:[], summary:{}, cart:[] };
const money = (value) => `Rs ${Number(value || 0).toLocaleString("en-PK",{maximumFractionDigits:2})}`;
const pick = (obj, keys, fallback="—") => { for (const k of keys) if (obj && obj[k] !== undefined && obj[k] !== null) return obj[k]; return fallback; };
const unwrap = (payload) => {
  if (payload && typeof payload === "object" && "data" in payload) return payload.data;
  return payload;
};
const asArray = (payload) => {
  const p = unwrap(payload);
  if (Array.isArray(p)) return p;
  if (p && typeof p === "object") {
    for (const key of ["data","items","products","categories","sales","results","records"]) if (Array.isArray(p[key])) return p[key];
  }
  return [];
};
const idOf = (item) => String(pick(item,["_id","id","product_id","sale_id","category_id"],""));
const showToast = (message, error=false) => {
  const el=$("#toast"); el.textContent=message; el.className=`toast show${error?" error":""}`;
  clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>el.className="toast",3000);
};
async function api(path, options={}) {
  const config={method:options.method||"GET",headers:{"Content-Type":"application/json",...(options.headers||{})}};
  if(options.body!==undefined) config.body=JSON.stringify(options.body);
  let response;
  try { response=await fetch(`${API_BASE}${path}`,config); }
  catch(e) { throw new Error(`Cannot reach API at ${API_BASE}. Check that FastAPI is running and CORS is enabled.`); }
  const raw=await response.text(); let data=null;
  try { data=raw?JSON.parse(raw):null; } catch { data=raw; }
  if(!response.ok) {
    const detail=data?.detail;
    const msg=typeof detail==="string"?detail:Array.isArray(detail)?detail.map(x=>x.msg).join(", "):data?.message||data?.detail||`Request failed (${response.status})`;
    throw new Error(msg);
  }
  if(data && data.status==="error") throw new Error(data.message||"Request failed");
  return data;
}
function setAuthMode(mode) {
  state.authMode=mode; const signup=mode==="signup";
  $("#auth-kicker").textContent=signup?"CREATE YOUR WORKSPACE":"WELCOME BACK";
  $("#auth-title").innerHTML=signup?"Set up your<br>workspace.":"Sign in to your<br>workspace.";
  $("#auth-description").textContent=signup?"A better way to keep your shop in order.":"Your shop, in good order.";
  $("#name-field").hidden=!signup; $("#auth-name").required=signup;
  $("#auth-password").autocomplete=signup?"new-password":"current-password";
  $("#auth-submit").innerHTML=signup?'Create account <span>↗</span>':'Sign in <span>↗</span>';
  $("#auth-switch-copy").textContent=signup?"Already have an account?":"New to Stockroom?";
  $("#auth-switch").textContent=signup?"Sign in":"Create an account";
}
$("#auth-switch").addEventListener("click",()=>setAuthMode(state.authMode==="login"?"signup":"login"));
$("#auth-form").addEventListener("submit",async(e)=>{
  e.preventDefault(); const btn=$("#auth-submit"); btn.disabled=true; btn.textContent="Please wait…";
  const email=$("#auth-email").value.trim(), password=$("#auth-password").value;
  try {
    if(state.authMode==="signup") {
      await api("/Admin/Signup",{method:"POST",body:{admin_name:$("#auth-name").value.trim(),admin_email:email,admin_password:password}});
      showToast("Account created. Sign in to continue."); setAuthMode("login"); $("#auth-password").value="";
    } else {
      const result=await api("/Admin/Login",{method:"POST",body:{admin_email:email,admin_password:password}});
      if(result?.status==="error") throw new Error(result.message||"Could not sign in");
      state.admin={name:result?.admin_name||email.split("@")[0],email}; // UI convenience only; not a protected session.
      enterApp();
    }
  } catch(err) { showToast(err.message,true); }
  finally { btn.disabled=false; btn.innerHTML=state.authMode==="signup"?'Create account <span>↗</span>':'Sign in <span>↗</span>'; }
});
function enterApp() {
  $("#auth-screen").hidden=true; $("#app-shell").hidden=false;
  const name=state.admin?.name||"Admin"; $("#profile-name").textContent=name; $("#profile-avatar").textContent=name.charAt(0).toUpperCase();
  $("#today-label").textContent=new Intl.DateTimeFormat("en",{weekday:"short",day:"2-digit",month:"short",year:"numeric"}).format(new Date()).toUpperCase();
  navigate("dashboard"); loadAll();
}
$("#logout-button").addEventListener("click",()=>{state.admin=null;state.cart=[];$("#app-shell").hidden=true;$("#auth-screen").hidden=false;$("#auth-password").value="";setAuthMode("login");});
function navigate(page) {
  state.page=page; $$(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`));
  $$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  $("#page-crumb").textContent=({dashboard:"OVERVIEW",products:"PRODUCTS",categories:"CATEGORIES",sales:"SALES HISTORY",billing:"NEW SALE"})[page]||page.toUpperCase();
  $("#sidebar").classList.remove("open");
  if(page==="products") loadProducts(); if(page==="categories") loadCategories(); if(page==="sales") loadSales(); if(page==="billing") renderBillProducts();
}
$$("[data-page]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
$$("[data-go]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.go)));
$("#menu-button").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
$("#refresh-dashboard").addEventListener("click",loadAll);

function getProductName(p){return pick(p,["product_name","name","title"],"Unnamed product")}
function getProductPrice(p){return Number(pick(p,["product_price","price","selling_price"],0))}
function getProductStock(p){return Number(pick(p,["product_stock","stock","quantity"],0))}
function getCategoryName(c){return pick(c,["category_name","name","title"],"Unnamed category")}
function getSaleTotal(s){return Number(pick(s,["total_amount","sale_total","total","bill_total","grand_total","amount"],0))}
function getSaleItems(s){const items=pick(s,["items","bill","products"],[]);return Array.isArray(items)?items:[]}
function getSaleCustomer(s){return pick(s,["customer_name","customer","name"],"Walk-in customer")}
function getDate(s){const raw=pick(s,["created_at","sale_date","date","timestamp"],"");if(!raw)return "—";const d=new Date(raw);return isNaN(d)?String(raw):d.toLocaleDateString("en",{day:"2-digit",month:"short",year:"numeric"});}
async function loadAll(){
  await Promise.allSettled([loadSummary(),loadProducts(),loadCategories(),loadSales()]);
  renderDashboard();
}
async function loadSummary(){
  try {state.summary=unwrap(await api("/Dashboard/summary"))||{};} catch(e){console.warn(e);state.summary={};}
}
async function loadProducts(){
  try {state.products=asArray(await api("/Products/getall")); renderProducts();renderBillProducts();} catch(e){showToast(e.message,true);$("#products-body").innerHTML=`<tr><td colspan="6" class="empty-cell">${escapeHtml(e.message)}</td></tr>`;}
}
async function loadCategories(){
  try {state.categories=asArray(await api("/Categories/getall"));renderCategories();} catch(e){showToast(e.message,true);$("#categories-grid").innerHTML=`<div class="panel"><p class="empty-copy">${escapeHtml(e.message)}</p></div>`;}
}
async function loadSales(){
  try {state.sales=asArray(await api("/Sales/getall"));renderSales();} catch(e){showToast(e.message,true);$("#sales-body").innerHTML=`<tr><td colspan="6" class="empty-cell">${escapeHtml(e.message)}</td></tr>`;}
}
function renderDashboard(){
  const s=state.summary||{}, products=state.products, sales=state.sales;
  const revenue=pick(s,["total_revenue","total_sales","revenue","sales_revenue"],sales.reduce((a,x)=>a+getSaleTotal(x),0));
  const orders=pick(s,["total_orders","total_sales_count","sales_count","orders"],sales.length);
  const productCount=pick(s,["total_products","products_count","product_count"],products.length);
  const low=products.filter(p=>getProductStock(p)<=Number(p.product_low_stock_limit??5));
  $("#stat-revenue").textContent=money(revenue);$("#stat-orders").textContent=Number(orders).toLocaleString();$("#stat-products").textContent=Number(productCount).toLocaleString();$("#stat-lowstock").textContent=low.length.toLocaleString();
  const totalUnits=products.reduce((a,p)=>a+getProductStock(p),0), lowUnits=low.reduce((a,p)=>a+getProductStock(p),0), healthy=Math.max(0,totalUnits-lowUnits);
  $("#stock-total").textContent=totalUnits.toLocaleString();$("#stock-low-count").textContent=low.length;$("#stock-healthy-count").textContent=Math.max(0,products.length-low.length);
  const lowPct=products.length?low.length/products.length*100:0;$("#stock-bar-low").style.width=`${lowPct}%`;$("#stock-bar-healthy").style.width=`${100-lowPct}%`;
  $("#low-stock-badge").textContent=low.length;
  $("#low-stock-list").innerHTML=low.slice(0,4).map(p=>`<div class="low-stock-row"><span class="product-mini">▤</span><div class="low-stock-meta"><strong>${escapeHtml(getProductName(p))}</strong><small>${escapeHtml(p.product_category||"Uncategorised")}</small></div><span class="stock-qty">${getProductStock(p)} left</span></div>`).join("")||'<p class="empty-copy">Everything looks healthy. Nice work.</p>';
  $("#recent-sales-body").innerHTML=sales.slice().reverse().slice(0,5).map(s=>`<tr><td><span class="sale-ref">#${escapeHtml(idOf(s).slice(-7)||"SALE")}</span><br>${escapeHtml(getSaleCustomer(s))}</td><td>${getSaleItems(s).length}</td><td>${money(getSaleTotal(s))}</td><td><span class="status-pill">Recorded</span></td></tr>`).join("")||'<tr><td colspan="4" class="empty-cell">No sales recorded yet.</td></tr>';
  drawSalesChart(sales);
}
function drawSalesChart(sales){
  const canvas=$("#sales-chart"), ctx=canvas.getContext("2d"), wrap=canvas.parentElement, rect=wrap.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  canvas.width=Math.max(300,rect.width)*dpr;canvas.height=Math.max(150,rect.height)*dpr;ctx.scale(dpr,dpr);
  const w=canvas.width/dpr,h=canvas.height/dpr,pad={l:38,r:12,t:12,b:27};
  ctx.clearRect(0,0,w,h);
  const grouped={};
  sales.forEach(s=>{const raw=pick(s,["created_at","sale_date","date"],null);const d=raw?new Date(raw):null;const key=d&&!isNaN(d)?d.toLocaleDateString("en",{day:"2-digit",month:"short"}):"Sale";grouped[key]=(grouped[key]||0)+getSaleTotal(s);});
  let entries=Object.entries(grouped).slice(-7);
  if(!entries.length){entries=[["Mon",0],["Tue",0],["Wed",0],["Thu",0],["Fri",0],["Sat",0],["Sun",0]];$("#chart-empty").hidden=false;}else $("#chart-empty").hidden=true;
  while(entries.length<7) entries.unshift(["",0]);
  const max=Math.max(1,...entries.map(e=>e[1]))*1.15, chartW=w-pad.l-pad.r,chartH=h-pad.t-pad.b;
  ctx.font='9px "DM Mono"';ctx.fillStyle="#9ba49c";ctx.strokeStyle="#edf0eb";ctx.lineWidth=1;
  for(let i=0;i<4;i++){const y=pad.t+chartH*i/3;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();ctx.fillText(i===0?shortMoney(max):i===3?"0":"",2,y+3);}
  const pts=entries.map((e,i)=>({x:pad.l+(chartW/(entries.length-1))*i,y:pad.t+chartH-(e[1]/max)*chartH,label:e[0],value:e[1]}));
  const grad=ctx.createLinearGradient(0,pad.t,0,h-pad.b);grad.addColorStop(0,"rgba(142,190,102,.24)");grad.addColorStop(1,"rgba(142,190,102,0)");
  ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.lineTo(pts.at(-1).x,h-pad.b);ctx.lineTo(pts[0].x,h-pad.b);ctx.closePath();ctx.fillStyle=grad;ctx.fill();
  ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle="#79a95c";ctx.lineWidth=2.4;ctx.lineJoin="round";ctx.stroke();
  pts.forEach(p=>{ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#79a95c";ctx.lineWidth=2;ctx.stroke();ctx.fillStyle="#9ba49c";ctx.font='9px "DM Mono"';ctx.textAlign="center";ctx.fillText(p.label,p.x,h-7);});
}
function shortMoney(n){return n>=1000000?`${(n/1000000).toFixed(1)}m`:n>=1000?`${(n/1000).toFixed(0)}k`:Math.round(n).toString();}
function renderProducts(){
  const term=$("#product-search").value.toLowerCase(), filter=$("#product-filter").value;
  const rows=state.products.filter(p=>getProductName(p).toLowerCase().includes(term)).filter(p=>filter!=="low"||getProductStock(p)<=Number(p.product_low_stock_limit??5));
  $("#products-body").innerHTML=rows.map(p=>{const low=getProductStock(p)<=Number(p.product_low_stock_limit??5);return `<tr><td><div class="product-name-cell"><span class="product-thumb">▤</span><span><strong>${escapeHtml(getProductName(p))}</strong><small>${escapeHtml(p.product_description||"No description")}</small></span></div></td><td>${escapeHtml(p.product_category||"—")}</td><td>${money(getProductPrice(p))}</td><td>${getProductStock(p)}</td><td><span class="status-pill" style="${low?"background:#fff3e2;color:#a87535":""}">${low?"Low stock":"In stock"}</span></td><td><div class="row-actions"><button class="mini-action" data-action="restock" data-id="${escapeHtml(idOf(p))}">Restock</button><button class="mini-action" data-action="edit-product" data-id="${escapeHtml(idOf(p))}">Edit</button><button class="mini-action danger" data-action="delete-product" data-id="${escapeHtml(idOf(p))}">×</button></div></td></tr>`;}).join("")||'<tr><td colspan="6" class="empty-cell">No matching products.</td></tr>';
  $("#products-count").textContent=`SHOWING ${rows.length} OF ${state.products.length} PRODUCTS`;
}
$("#product-search").addEventListener("input",renderProducts);$("#product-filter").addEventListener("change",renderProducts);$("#reload-products").addEventListener("click",loadProducts);
$("#products-body").addEventListener("click",async e=>{const b=e.target.closest("button[data-action]");if(!b)return;const p=state.products.find(x=>idOf(x)===b.dataset.id);if(!p)return;
  if(b.dataset.action==="edit-product")openProductModal(p);if(b.dataset.action==="restock")openRestockModal(p);if(b.dataset.action==="delete-product"&&confirm(`Delete ${getProductName(p)}?`)){try{await api(`/Products/delete/${encodeURIComponent(idOf(p))}`,{method:"DELETE"});showToast("Product deleted");await loadProducts();renderDashboard();}catch(err){showToast(err.message,true);}}
});
$("#add-product").addEventListener("click",()=>openProductModal());
function openProductModal(product=null){
  const editing=!!product; const categoryOptions=state.categories.map(c=>`<option value="${escapeAttr(getCategoryName(c))}" ${product?.product_category===getCategoryName(c)?"selected":""}>${escapeHtml(getCategoryName(c))}</option>`).join("");
  openModal(`<div class="modal-inner"><p class="eyebrow">${editing?"INVENTORY / EDIT":"INVENTORY / NEW ITEM"}</p><h2>${editing?"Edit product":"Add a product"}</h2><p>Keep the details accurate so stock and sales stay in sync.</p><form id="product-form"><div class="field"><label>PRODUCT NAME</label><input name="product_name" required value="${escapeAttr(product?.product_name||"")}" placeholder="e.g. Whole milk 1L"></div><div class="field"><label>CATEGORY</label><select name="product_category" required><option value="">Select a category</option>${categoryOptions}</select></div><div class="form-two"><div class="field"><label>PRICE (PKR)</label><input name="product_price" type="number" min=".01" step=".01" required value="${product?.product_price??""}"></div><div class="field"><label>STOCK QUANTITY</label><input name="product_stock" type="number" min="0" step="1" required value="${product?.product_stock??0}"></div></div><div class="field"><label>LOW STOCK ALERT AT</label><input name="product_low_stock_limit" type="number" min="0" value="${product?.product_low_stock_limit??5}"></div><div class="field"><label>DESCRIPTION</label><input name="product_description" value="${escapeAttr(product?.product_description||"")}" placeholder="Optional product description"></div><div class="modal-actions"><button type="button" class="button button-outline" data-close>Cancel</button><button class="button button-primary">${editing?"Save changes":"Create product"}</button></div></form></div>`);
  $("#product-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.target);const body={product_name:f.get("product_name").trim(),product_category:f.get("product_category"),product_price:Number(f.get("product_price")),product_stock:Number(f.get("product_stock")),product_low_stock_limit:Number(f.get("product_low_stock_limit")||5),product_description:f.get("product_description").trim()||null};try{await api(editing?`/Products/update/${encodeURIComponent(idOf(product))}`:"/Products/create",{method:editing?"PUT":"POST",body});$("#entity-dialog").close();showToast(editing?"Product updated":"Product created");await loadProducts();renderDashboard();}catch(err){showToast(err.message,true);}});
}
function openRestockModal(p){openModal(`<div class="modal-inner"><p class="eyebrow">INVENTORY / RESTOCK</p><h2>Restock item</h2><p>${escapeHtml(getProductName(p))} currently has ${getProductStock(p)} units.</p><form id="restock-form"><div class="field"><label>QUANTITY TO ADD</label><input name="restock_quantity" type="number" min="1" step="1" required placeholder="Enter quantity"></div><div class="modal-actions"><button type="button" class="button button-outline" data-close>Cancel</button><button class="button button-primary">Update stock</button></div></form></div>`);
  $("#restock-form").addEventListener("submit",async e=>{e.preventDefault();const qty=Number(new FormData(e.target).get("restock_quantity"));try{await api(`/Products/restock/${encodeURIComponent(idOf(p))}`,{method:"PATCH",body:{restock_quantity:qty}});$("#entity-dialog").close();showToast("Stock updated");await loadProducts();renderDashboard();}catch(err){showToast(err.message,true);}});
}
function renderCategories(){
  $("#categories-grid").innerHTML=state.categories.map((c,i)=>`<article class="panel category-card"><span class="category-index">CATEGORY / ${String(i+1).padStart(2,"0")}</span><div class="row-actions"><button class="mini-action" data-action="edit-category" data-id="${escapeHtml(idOf(c))}">Edit</button><button class="mini-action danger" data-action="delete-category" data-id="${escapeHtml(idOf(c))}">×</button></div><h3>${escapeHtml(getCategoryName(c))}</h3><p>${escapeHtml(c.category_description||"A place for related products.")}</p></article>`).join("")||'<div class="panel"><p class="empty-copy">No categories yet. Create your first one.</p></div>';
}
$("#add-category").addEventListener("click",()=>openCategoryModal());$("#categories-grid").addEventListener("click",async e=>{const b=e.target.closest("button[data-action]");if(!b)return;const c=state.categories.find(x=>idOf(x)===b.dataset.id);if(!c)return;if(b.dataset.action==="edit-category")openCategoryModal(c);if(b.dataset.action==="delete-category"&&confirm(`Delete category ${getCategoryName(c)}?`)){try{await api(`/Categories/delete/${encodeURIComponent(idOf(c))}`,{method:"DELETE"});showToast("Category deleted");await loadCategories();}catch(err){showToast(err.message,true);}}});
function openCategoryModal(category=null){const editing=!!category;openModal(`<div class="modal-inner"><p class="eyebrow">CATALOGUE / ${editing?"EDIT":"NEW"}</p><h2>${editing?"Edit category":"Create a category"}</h2><p>Use clear names to keep your product catalogue organised.</p><form id="category-form"><div class="field"><label>CATEGORY NAME</label><input name="category_name" required value="${escapeAttr(category?.category_name||"")}" placeholder="e.g. Dairy & chilled"></div><div class="field"><label>DESCRIPTION</label><input name="category_description" value="${escapeAttr(category?.category_description||"")}" placeholder="Optional description"></div><div class="modal-actions"><button type="button" class="button button-outline" data-close>Cancel</button><button class="button button-primary">${editing?"Save changes":"Create category"}</button></div></form></div>`);
  $("#category-form").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.target);const body={category_name:f.get("category_name").trim(),category_description:f.get("category_description").trim()||null};try{await api(editing?`/Categories/update/${encodeURIComponent(idOf(category))}`:"/Categories/create",{method:editing?"PUT":"POST",body});$("#entity-dialog").close();showToast(editing?"Category updated":"Category created");await loadCategories();}catch(err){showToast(err.message,true);}});
}
function renderSales(){const term=$("#sales-search").value.toLowerCase();const rows=state.sales.filter(s=>getSaleCustomer(s).toLowerCase().includes(term)||idOf(s).toLowerCase().includes(term));$("#sales-body").innerHTML=rows.slice().reverse().map(s=>`<tr><td><span class="sale-ref">#${escapeHtml(idOf(s).slice(-8)||"SALE")}</span></td><td>${escapeHtml(getSaleCustomer(s))}</td><td>${escapeHtml(getDate(s))}</td><td>${getSaleItems(s).length}</td><td>${money(getSaleTotal(s))}</td><td><div class="row-actions"><button class="mini-action" data-action="view-sale" data-id="${escapeHtml(idOf(s))}">View</button><button class="mini-action danger" data-action="cancel-sale" data-id="${escapeHtml(idOf(s))}">Cancel</button></div></td></tr>`).join("")||'<tr><td colspan="6" class="empty-cell">No sales found.</td></tr>';$("#sales-count").textContent=`${rows.length} TRANSACTION${rows.length===1?"":"S"}`;}
$("#sales-search").addEventListener("input",renderSales);$("#reload-sales").addEventListener("click",loadSales);
$("#sales-body").addEventListener("click",async e=>{const b=e.target.closest("button[data-action]");if(!b)return;const id=b.dataset.id;if(b.dataset.action==="cancel-sale"&&confirm("Cancel this sale? This will call your delete endpoint.")){try{await api(`/Sales/delete/${encodeURIComponent(id)}`,{method:"DELETE"});showToast("Sale cancelled");await loadSales();await loadProducts();renderDashboard();}catch(err){showToast(err.message,true);}}if(b.dataset.action==="view-sale"){try{const s=unwrap(await api(`/Sales/getbyid/${encodeURIComponent(id)}`));const sale=Array.isArray(s)?s[0]:s;const items=getSaleItems(sale);openModal(`<div class="modal-inner"><p class="eyebrow">TRANSACTION / DETAIL</p><h2>Sale #${escapeHtml(id.slice(-8))}</h2><p>${escapeHtml(getSaleCustomer(sale))} · ${escapeHtml(getDate(sale))}</p><div class="sale-detail-list">${items.map(it=>`<div class="bill-product-row"><div class="bill-product-info"><strong>${escapeHtml(pick(it,["product_name","name"],"Product"))}</strong><small>Qty ${Number(pick(it,["quantity","product_qty"],0))}</small></div><strong>${money(pick(it,["subtotal","total","price"],0))}</strong></div>`).join("")}</div><div class="cart-summary"><div class="cart-total"><span>Total</span><strong>${money(getSaleTotal(sale))}</strong></div></div></div>`);}catch(err){showToast(err.message,true);}}});

function renderBillProducts(){const term=$("#bill-search").value.toLowerCase();const rows=state.products.filter(p=>getProductName(p).toLowerCase().includes(term)&&getProductStock(p)>0);$("#bill-product-list").innerHTML=rows.map(p=>`<div class="bill-product-row"><span class="product-thumb">▤</span><div class="bill-product-info"><strong>${escapeHtml(getProductName(p))}</strong><small>${escapeHtml(p.product_category||"Uncategorised")} · ${getProductStock(p)} available</small></div><span class="bill-price">${money(getProductPrice(p))}</span><button class="add-to-cart" data-add="${escapeHtml(idOf(p))}" aria-label="Add ${escapeAttr(getProductName(p))}">+</button></div>`).join("")||'<p class="empty-copy">No available products match your search.</p>';}
$("#bill-search").addEventListener("input",renderBillProducts);
$("#bill-product-list").addEventListener("click",e=>{const b=e.target.closest("[data-add]");if(!b)return;const p=state.products.find(x=>idOf(x)===b.dataset.add);if(!p)return;const line=state.cart.find(x=>x.id===idOf(p));if(line){if(line.quantity>=getProductStock(p))return showToast("Not enough stock available",true);line.quantity++;}else state.cart.push({id:idOf(p),name:getProductName(p),price:getProductPrice(p),quantity:1,stock:getProductStock(p)});renderCart();});
function renderCart(){const el=$("#cart-items");el.innerHTML=state.cart.map(line=>`<div class="cart-line"><div class="cart-line-info"><strong>${escapeHtml(line.name)}</strong><small>${money(line.price)} each</small></div><div class="qty-control"><button data-qty="-1" data-id="${escapeHtml(line.id)}">−</button><span>${line.quantity}</span><button data-qty="1" data-id="${escapeHtml(line.id)}">+</button></div><strong class="cart-line-total">${money(line.price*line.quantity)}</strong></div>`).join("")||'<div class="cart-empty">Your order is empty.<br><span>Add products to get started.</span></div>';const qty=state.cart.reduce((a,x)=>a+x.quantity,0),total=state.cart.reduce((a,x)=>a+x.price*x.quantity,0);$("#cart-quantity").textContent=qty;$("#cart-total").textContent=money(total);$("#complete-sale").disabled=!state.cart.length;renderBillProducts();}
$("#cart-items").addEventListener("click",e=>{const b=e.target.closest("[data-qty]");if(!b)return;const line=state.cart.find(x=>x.id===b.dataset.id);if(!line)return;const next=line.quantity+Number(b.dataset.qty);if(next<=0)state.cart=state.cart.filter(x=>x!==line);else if(next<=line.stock)line.quantity=next;else showToast("Not enough stock available",true);renderCart();});
$("#clear-cart").addEventListener("click",()=>{state.cart=[];renderCart();});
$("#complete-sale").addEventListener("click",async()=>{if(!state.cart.length)return;const body={customer_name:$("#customer-name").value.trim()||null,items:state.cart.map(x=>({product_id:x.id,quantity:x.quantity}))};const btn=$("#complete-sale");btn.disabled=true;btn.textContent="Recording sale…";try{await api("/Sales/create",{method:"POST",body});state.cart=[];$("#customer-name").value="";renderCart();showToast("Sale recorded successfully");await Promise.all([loadSales(),loadProducts(),loadSummary()]);renderDashboard();navigate("sales");}catch(err){showToast(err.message,true);}finally{btn.disabled=!state.cart.length;btn.innerHTML='Complete sale <span>↗</span>';}});

function openModal(content){$("#modal-content").innerHTML=content;$("#entity-dialog").showModal();}
$("#entity-dialog").addEventListener("click",e=>{if(e.target===e.currentTarget)e.currentTarget.close();});
$("#entity-dialog").addEventListener("click",e=>{if(e.target.closest("[data-close]"))$("#entity-dialog").close();});
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function escapeAttr(v){return escapeHtml(v).replace(/`/g,"&#96;");}
window.addEventListener("resize",()=>{if(state.page==="dashboard")drawSalesChart(state.sales);});
setAuthMode("login");
