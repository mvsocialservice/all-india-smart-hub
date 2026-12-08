
import { createClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY")!;
const MODEL = Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite";

const db = createClient(URL, KEY);

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};

const plans: Record<string, { amount: number; days: number }> = {
  Basic: { amount: 199, days: 2 },
  Premium: { amount: 299, days: 5 },
  Ultra: { amount: 399, days: 7 },
  "Ultra Pro": { amount: 500, days: 10 }
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" }
  });
}

function slugify(value: string) {
  return value.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 45) || "my-website";
}

function uuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

async function getAdmin(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Admin login જરૂરી છે.");

  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new Error("Invalid Admin Login.");

  const { data: admin } = await db
    .from("admin_users")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (!admin) throw new Error("Admin permission નથી.");
  return data.user;
}

async function geminiText(prompt: string, temperature = 0.7, maxOutputTokens = 8192) {
  if (!GEMINI_KEY) throw new Error("Gemini API key is not configured.");
  let lastError = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature, maxOutputTokens }
        })
      }
    );
    const raw = await response.text();
    let result: any = {};
    try { result = raw ? JSON.parse(raw) : {}; }
    catch { result = { error: { message: raw.slice(0, 300) } }; }

    if (response.ok) {
      const output = result?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "").join("") || "";
      if (!output.trim()) throw new Error("Gemini returned an empty response. Please try again.");
      return output;
    }

    lastError = String(result?.error?.message || `HTTP ${response.status}`);
    const retryable = [429, 500, 502, 503, 504].includes(response.status);
    console.error("Gemini request failed:", response.status, lastError.slice(0, 240));
    if (!retryable || attempt === 2) break;
    await new Promise(resolve => setTimeout(resolve, 900 * (attempt + 1)));
  }
  throw new Error("Gemini AI અત્યારે જવાબ આપી શકતું નથી. થોડી વાર પછી ફરી પ્રયાસ કરો.");
}

function addCreatorCredit(input: string) {
  const credit = '<div id="ram-meet-credit" style="display:block;width:100%;text-align:center;margin:10px auto 18px;padding:6px 12px;font:700 13px/1.4 Arial,sans-serif;letter-spacing:1.2px;color:#8fefff;text-shadow:0 0 10px #00cfff55">Ram Meet</div>';
  let html = input.replace(/<div\s+id=["']ram-meet-credit["'][\s\S]*?<\/div>/gi, "");
  if (/<\/h1\s*>/i.test(html)) {
    html = html.replace(/<\/h1\s*>/i, match => match + credit);
  } else if (/<body\b[^>]*>/i.test(html)) {
    html = html.replace(/<body\b[^>]*>/i, match => match + credit);
  } else {
    html += credit;
  }
  return html;
}

function stripCreatorCredit(input: string) {
  return input.replace(/<div\s+id=["']ram-meet-credit["'][\s\S]*?<\/div>/gi, "");
}

function addHouseAds(input: string) {
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const script = "(function(){if(window.__ramMeetHouseAdsStarted)return;window.__ramMeetHouseAdsStarted=true;var style=document.createElement('style');style.textContent='#mv-house-ad{position:fixed;z-index:2147483000;left:50%;bottom:18px;transform:translateX(-50%);width:min(92vw,420px);padding:17px 18px 15px;border:1px solid #46d9ff;border-radius:18px;background:linear-gradient(135deg,#071a32f5,#17103af5);box-shadow:0 16px 48px #000b,0 0 28px #00cfff55;color:#f5fbff;font:15px/1.45 system-ui,Arial;text-align:center}#mv-house-ad strong{display:block;font-size:18px;letter-spacing:1px;color:#8ef3ff;margin-bottom:5px}#mv-house-ad p{margin:5px 0 12px}#mv-house-ad a{display:inline-block;padding:9px 14px;border-radius:10px;background:#087eae;color:#fff;text-decoration:none;font-weight:700}#mv-house-ad button{position:absolute;right:8px;top:6px;border:0;background:transparent;color:#fff;font-size:23px;cursor:pointer;line-height:1}#mv-house-ad button[hidden]{display:none}';document.head.appendChild(style);function showAd(){var box=document.getElementById('mv-house-ad');if(!box){box=document.createElement('aside');box.id='mv-house-ad';box.setAttribute('role','dialog');box.setAttribute('aria-label','Website promotion');document.body.appendChild(box);}box.innerHTML='<button type=\"button\" aria-label=\"Close advertisement\" hidden>×</button><strong>M.V. SMART WORK</strong><p>તમારી પોતાની Professional Website AI થી બનાવો. તમારા Business ને Online ઓળખ આપો!</p><a href=\"https://mvsocialservice.github.io/all-india-smart-hub/\" target=\"_blank\" rel=\"noopener noreferrer\">Explore Website Builder</a>';var close=box.querySelector('button');close.hidden=true;close.onclick=function(){box.remove();};window.setTimeout(function(){if(box.isConnected)close.hidden=false;},5000);}function schedulePair(){window.setTimeout(showAd,180000);window.setTimeout(showAd,900000);}schedulePair();window.setInterval(schedulePair,1800000);})();";
  const tag = '<script nonce="' + nonce + '">' + script + '</script>';
  let html = input;
  if (/<\/body\s*>/i.test(html)) html = html.replace(/<\/body\s*>/i, tag + '</body>');
  else html += tag;
  return { html, nonce };
}

async function generateHTML(
  business: string,
  idea: string,
  category: string,
  language: string,
  templateId: string | null = null,
  contactDetails: Record<string, string> = {},
  customDetails: { name: string; text: string } = { name: "", text: "" }
) {
  const contactText = Object.entries(contactDetails)
    .filter(([_, value]) => String(value || "").trim())
    .map(([key, value]) => `${key}: ${String(value).trim().slice(0, 240)}`)
    .join("\n") || "No contact details supplied.";
  const prompt = `
Create a complete, professional, responsive business website in HTML.
Business name: ${business}
Category: ${category}
Language: ${language}
Design template: ${templateId || "Owner-selected default"}
Customer-provided public contact details (use only these exact details; do not invent any):
${contactText}
Requirements: ${idea}

CUSTOM CUSTOMER-PROVIDED WEBSITE DETAIL:
Detail name: ${String(customDetails.name || "").trim().slice(0, 100) || "Not supplied"}
Detail text: ${String(customDetails.text || "").trim().slice(0, 1500) || "Not supplied"}
If the customer supplied a detail name or text, include it naturally and visibly in a suitable section of the website. Preserve the customer wording and meaning. Do not invent extra facts. Omit this custom detail section entirely when both values are empty.

CONTACT DETAILS DISPLAY RULES: Create a clearly visible, well-designed Contact section (or Contact Us block) on the generated website whenever at least one contact detail is supplied. Display each supplied detail with a clear label. Make phone numbers clickable with tel: links, email clickable with mailto:, and WhatsApp clickable with a wa.me link using the supplied number (normalize spaces and punctuation only for the link; display the original supplied number). Show the supplied address and Instagram profile/username clearly; make Instagram clickable only when a valid profile URL can be formed. Include supplied other details such as opening hours or service area in the contact/info section. Use ONLY supplied values; never invent missing details, links, phone numbers, email addresses, addresses, opening hours, or social accounts. If a field is empty, omit it completely. Do not display blank labels or placeholder contact information.

Return ONLY complete HTML code. Include CSS inside style tags.
Use mobile responsive design. Make it attractive and functional. For Basic templates use clean flat layouts. For Premium templates create a distinctive 3D visual style with layered depth, perspective, animated gradients and responsive 3D effects.
Do not include markdown fences. Do not claim fake contact details,
fake reviews, fake addresses or fake payment information.
`;
  let html = await geminiText(prompt, 0.7, 8192);
  html = html.replace(/^```html\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "").trim();
  if (!html.toLowerCase().includes("<html") || !html.toLowerCase().includes("</html>")) {
    throw new Error("AI did not return valid HTML. Please try again.");
  }
  return html;
}

async function reviseHTML(existingHtml:string, changeRequest:string, business:string, category:string, language:string, templateId:string|null){
 const prompt=`Update this existing responsive website. Keep its identity and existing useful content, apply the requested changes, and return the complete updated HTML only.
 Business: ${business}\nCategory: ${category}\nLanguage: ${language}\nDesign template: ${templateId||"existing design"}\nRequested changes: ${changeRequest}\n
 Existing HTML follows:\n${existingHtml.slice(0,28000)}\n
 Do not add fake contact details, reviews, addresses or payment information. Return complete HTML with embedded CSS, no markdown fences.`;
 let html=await geminiText(prompt,0.5,8192);
 html=html.replace(/^```html\s*/i,"").replace(/^```\s*/i,"").replace(/\s*```$/,"").trim();
 if(!html.toLowerCase().includes("<html")||!html.toLowerCase().includes("</html>"))throw new Error("AI did not return valid HTML.");return html;
}

async function saveSite(
  html: string,
  business: string,
  category: string,
  orderId: number | null,
  templateId: string | null = null,
  published = false
) {
  const slug = slugify(business) + "-" + crypto.randomUUID().slice(0, 8);

  const { error } = await db.from("public_sites").insert({
    order_id: orderId,
    slug,
    business_name: business,
    category,
    html,
    published,
    template_id: templateId
  });

  if (error) {
    console.error("Save site error:", error);
    throw new Error("Website could not be saved.");
  }

  return {
    slug,
    public_url: `${URL}/functions/v1/hyper-endpoint?site=${encodeURIComponent(slug)}`
  };
}

async function createOrder(body: any) {
  const plan = body.plan === "Premium" ? plans.Premium : null;
  const selectedDesign = String(body.selected_design || "");
  if (!plan || selectedDesign !== "premium-1") throw new Error("Choose the ₹299 Prime & Unique plan.");
  const designFee = selectedDesign === "premium-2" ? 20 : 0;
  const totalAmount = plan.amount + designFee;
  if (body.amount && Number(body.amount) !== totalAmount) throw new Error("Plan and design total does not match.");

  const name = String(body.name || "").trim();
  const mobile = String(body.mobile || "").trim();
  const email = String(body.email || "").trim();
  const utr = String(body.utr || "").trim();
  const business = String(body.business_name || "").trim();

  if (!name || !mobile || !utr || !business) throw new Error("Please complete all required order details.");
  if (!/^\d{10}$/.test(mobile)) throw new Error("Enter a valid 10-digit mobile number.");

  if (!/^[a-zA-Z0-9-]{6,100}$/.test(utr)) {
    throw new Error("Invalid transaction reference.");
  }

  const base64 = String(body.screenshot_base64 || "");
  const type = String(body.screenshot_type || "");

  const mime: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  };

  if (!mime[type] || !base64 || base64.length > 7_000_000) {
    throw new Error("Valid payment screenshot is required (maximum 5 MB).");
  }

  const { data: duplicate } = await db
    .from("orders")
    .select("id")
    .eq("utr", utr)
    .maybeSingle();

  if (duplicate) throw new Error("This UTR has already been submitted.");

  const { data: customer, error: customerError } = await db
    .from("customers")
    .insert({
      name,
      mobile,
      email: email || null,
      instagram: String(body.instagram || "").trim()
    })
    .select("id")
    .single();

  if (customerError || !customer) {
    throw new Error("Customer record could not be created.");
  }

  const path = `${crypto.randomUUID()}.${mime[type]}`;
  const binary = Uint8Array.from(
    atob(base64),
    (c) => c.charCodeAt(0)
  );

  const { error: uploadError } = await db.storage
    .from("payment-proofs")
    .upload(path, binary, {
      contentType: type,
      upsert: false
    });

  if (uploadError) {
    console.error("Screenshot upload error:", uploadError);
    throw new Error("Payment screenshot upload failed.");
  }

  const { data: order, error: orderError } = await db
    .from("orders")
    .insert({
      customer_id: customer.id,
      plan: body.plan,
      amount: totalAmount,
      selected_design: selectedDesign,
      premium_design_approved: false,
      utr,
      status: "pending",
      mobile,
      customer_email: email,
      customer_name: name,
      instagram: String(body.instagram || "").trim(),
      category: String(body.category || "").trim(),
      business_name: business,
      website_idea: String(body.website_idea || "").trim(),
      language: String(body.language || "English"),
      screenshot_path: path,
      build_used: false
    })
    .select("id")
    .single();

  if (orderError || !order) {
    console.error("Order insert error:", orderError);
    throw new Error("Order could not be saved. Contact admin before submitting again.");
  }

  return {
    success: true,
    order_id: order.id,
    message: "Order submitted. Awaiting admin verification."
  };
}

async function listOrders() {
  const { data, error } = await db
    .from("orders")
    .select("*")
    .or("dashboard_hidden.is.null,dashboard_hidden.eq.false")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw new Error("Could not load orders.");

  const orderIds = (data || []).map((order:any) => order.id);
  let sites:any[] = [];
  if (orderIds.length) {
    const { data: siteRows, error: siteError } = await db
      .from("public_sites")
      .select("slug,order_id,business_name,published,category,created_at")
      .in("order_id", orderIds);
    if (siteError) throw new Error("Could not load customer websites.");
    sites = siteRows || [];
  }

  const sitesByOrder = new Map<string, any[]>();
  for (const site of sites) {
    const key = String(site.order_id);
    if (!sitesByOrder.has(key)) sitesByOrder.set(key, []);
    sitesByOrder.get(key)!.push(site);
  }

  const orders = await Promise.all((data || []).map(async (order:any) => {
    let screenshot_url = null;
    if (order.screenshot_path) {
      const { data: signed } = await db.storage
        .from("payment-proofs")
        .createSignedUrl(order.screenshot_path, 300);
      screenshot_url = signed?.signedUrl || null;
    }
    return { ...order, screenshot_url, sites: sitesByOrder.get(String(order.id)) || [] };
  }));

  return { orders };
}

async function decideOrder(body: any) {
  const id = Number(body.order_id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Invalid order ID.");
  }

  const { data: order, error } = await db
    .from("orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !order) throw new Error("Order not found.");
  if (order.status !== "pending") {
    throw new Error("This order has already been processed.");
  }

  if (body.decision === "reject") {
    const { error: updateError } = await db
      .from("orders")
      .update({ status: "rejected" })
      .eq("id", id)
      .eq("status", "pending");

    if (updateError) throw new Error("Could not reject order.");
    return { success: true, status: "rejected" };
  }

  if (body.decision !== "approve") {
    throw new Error("Invalid admin decision.");
  }

  const plan = plans[order.plan];
  const selectedDesign = String(order.selected_design || "");
  const designFee = selectedDesign === "premium-2" ? 20 : 0;
  if (!plan || !/^(basic-1|premium-[1-2])$/.test(selectedDesign) || Number(order.amount) !== plan.amount + designFee) {
    throw new Error("Order plan, design, or amount is invalid.");
  }

  const token = crypto.randomUUID();
  const expiry = new Date(Date.now() + plan.days * 86400000).toISOString();

  const { data: updated, error: updateError } = await db
    .from("orders")
    .update({
      status: "approved",
      access_token: token,
      access_expires_at: expiry,
      premium_design_approved: selectedDesign.startsWith("premium-")
    })
    .eq("id", id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (updateError || !updated) {
    throw new Error("Order approval failed.");
  }

  return {
    success: true,
    status: "approved",
    access_token: token,
    expires_at: expiry
  };
}


async function createServicePayment(body: any) {
  const token = String(body.access_token || "");
  const { data: order, error } = await db.from("orders").select("*")
    .eq("access_token", token).eq("status", "approved").maybeSingle();
  if (error || !order || !order.access_expires_at || new Date(order.access_expires_at).getTime() < Date.now()) throw new Error("Approved active order required.");
  const type = String(body.service_type || "");
  if (type === "design_upgrade" && order.premium_design_approved) throw new Error("Premium design is already approved.");
  const { data: pendingRequest } = await db.from("service_payments").select("id").eq("order_id", order.id).eq("service_type", type).eq("status", "pending").maybeSingle();
  if (pendingRequest) throw new Error("A payment request is already pending.");
  const isPublish = type === "publish";
  if (!isPublish && type !== "design_upgrade") throw new Error("Invalid service type.");
  if (isPublish && !body.site_slug) throw new Error("Website must be generated before publishing.");
  if (isPublish) {
    const { data: site } = await db.from("public_sites").select("slug,order_id").eq("slug", String(body.site_slug)).eq("order_id", order.id).maybeSingle();
    if (!site) throw new Error("Website not found for this order.");
  }
  const plan = String(body.publish_plan || "");
  const amount = isPublish ? (plan === "year" ? 20 : plan === "unlimited" ? 50 : 0) : 20;
  if (!amount) throw new Error("Invalid publish plan.");
  const utr = String(body.utr || "").trim();
  if (!/^[a-zA-Z0-9-]{6,100}$/.test(utr)) throw new Error("Invalid UTR.");
  const mime: Record<string,string> = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
  const typeMime = String(body.screenshot_type || "");
  const base64 = String(body.screenshot_base64 || "");
  if (!mime[typeMime] || !base64 || base64.length > 7000000) throw new Error("Valid payment screenshot required (max 5 MB).");
  const {data: dup}=await db.from("service_payments").select("id").eq("utr",utr).maybeSingle();
  if(dup) throw new Error("This UTR has already been submitted.");
  const path = crypto.randomUUID()+"."+mime[typeMime];
  const binary=Uint8Array.from(atob(base64),(c)=>c.charCodeAt(0));
  const {error:upErr}=await db.storage.from("payment-proofs").upload(path,binary,{contentType:typeMime,upsert:false});
  if(upErr) throw new Error("Screenshot upload failed.");
  const {data:request,error:insErr}=await db.from("service_payments").insert({
    order_id:order.id,service_type:type,amount,publish_plan:isPublish?plan:null,
    site_slug:isPublish?String(body.site_slug):null,utr,screenshot_path:path,status:"pending"
  }).select("id").single();
  if(insErr||!request) throw new Error("Could not save payment request.");
  return {success:true,request_id:request.id,status:"pending"};
}
async function listServicePayments(){
  const {data,error}=await db.from("service_payments").select("*").order("created_at",{ascending:false}).limit(100);
  if(error) throw new Error("Could not load service payments.");
  const requests=await Promise.all((data||[]).map(async(r:any)=>{
    const {data:signed}=await db.storage.from("payment-proofs").createSignedUrl(r.screenshot_path,300);
    return {...r,screenshot_url:signed?.signedUrl||null};
  }));
  return {requests};
}
async function decideServicePayment(body:any){
  const id=Number(body.request_id);
  if(!Number.isInteger(id)||id<=0) throw new Error("Invalid request ID.");
  const {data:r,error}=await db.from("service_payments").select("*").eq("id",id).maybeSingle();
  if(error||!r||r.status!=="pending") throw new Error("Pending request not found.");
  if(body.decision==="reject"){
    const {error:e}=await db.from("service_payments").update({status:"rejected",reviewed_at:new Date().toISOString()}).eq("id",id).eq("status","pending");
    if(e) throw new Error("Could not reject payment.");
    return {success:true,status:"rejected"};
  }
  if(body.decision!=="approve") throw new Error("Invalid decision.");
  if(r.service_type==="design_upgrade"){
    const {error:e}=await db.from("orders").update({premium_design_approved:true}).eq("id",r.order_id).eq("status","approved");
    if(e) throw new Error("Could not activate premium design.");
  }else{
    const expiry=r.publish_plan==="year"?new Date(Date.now()+365*86400000).toISOString():null;
    const {error:e}=await db.from("public_sites").update({published:true,expires_at:expiry,updated_at:new Date().toISOString()}).eq("slug",r.site_slug).eq("order_id",r.order_id);
    if(e) throw new Error("Could not publish website.");
  }
  const {error:updateError}=await db.from("service_payments").update({status:"approved",reviewed_at:new Date().toISOString()}).eq("id",id).eq("status","pending");
  if(updateError) throw new Error("Could not record approval.");
  return {success:true,status:"approved"};
}


async function publishCustomerSite(body: any, req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\\s+/i, "");
  if (!uuid(token)) throw new Error("Approved order access required.");
  const { data: order, error: orderError } = await db.from("orders")
    .select("id,access_expires_at,status")
    .eq("access_token", token).eq("status", "approved").maybeSingle();
  if (orderError || !order) throw new Error("Approved order required.");
  if (!order.access_expires_at || new Date(order.access_expires_at).getTime() < Date.now()) {
    throw new Error("Your plan has expired.");
  }
  const slug = String(body.site_slug || "").trim();
  if (!slug) throw new Error("Website not found.");
  const { data: site, error: siteError } = await db.from("public_sites")
    .select("slug,order_id").eq("slug", slug).eq("order_id", order.id).maybeSingle();
  if (siteError || !site) throw new Error("Website not found for this approved order.");
  const { error: updateError } = await db.from("public_sites")
    .update({ published: true, expires_at: null, updated_at: new Date().toISOString() })
    .eq("slug", slug).eq("order_id", order.id);
  if (updateError) throw new Error("Website could not be published. Please try again.");
  return { success: true, published: true, slug,
    public_url: `${URL}/functions/v1/hyper-endpoint?site=${encodeURIComponent(slug)}` };
}

async function unpublishCustomerSite(body: any, req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\\s+/i, "");
  if (!uuid(token)) throw new Error("Approved order access required.");
  const { data: order, error: orderError } = await db.from("orders")
    .select("id,access_expires_at,status")
    .eq("access_token", token).eq("status", "approved").maybeSingle();
  if (orderError || !order) throw new Error("Approved order required.");
  if (!order.access_expires_at || new Date(order.access_expires_at).getTime() < Date.now()) {
    throw new Error("Your plan has expired.");
  }
  const slug = String(body.site_slug || "").trim();
  if (!slug) throw new Error("Website not found.");
  const { data: site, error: siteError } = await db.from("public_sites")
    .select("slug,order_id").eq("slug", slug).eq("order_id", order.id).maybeSingle();
  if (siteError || !site) throw new Error("Website not found for this approved order.");
  const { error: updateError } = await db.from("public_sites")
    .update({ published: false, expires_at: null, updated_at: new Date().toISOString() })
    .eq("slug", slug).eq("order_id", order.id);
  if (updateError) throw new Error("Website could not be unpublished. Please try again.");
  return { success: true, published: false, slug };
}

async function adminListCustomerSites(){
 const {data:sites,error}=await db.from("public_sites").select("slug,order_id,business_name,category,published,created_at,updated_at").not("order_id","is",null).order("created_at",{ascending:false}).limit(500);
 if(error)throw new Error("Customer Websites ની યાદી લાવી શકાયી નથી.");
 const ids=[...new Set((sites||[]).map((s:any)=>s.order_id).filter((id:any)=>id!==null))];
 let orders:any[]=[];
 if(ids.length){
  const {data,error:orderError}=await db.from("orders").select("id,customer_name,mobile,status,plan").in("id",ids);
  if(orderError)throw new Error("Customer order details લાવી શકાયા નથી.");
  orders=data||[];
 }
 const byId=new Map(orders.map((o:any)=>[String(o.id),o]));
 return {sites:(sites||[]).map((site:any)=>{const order:any=byId.get(String(site.order_id))||{};return {...site,customer_name:order.customer_name||"",mobile:order.mobile||"",order_status:order.status||"",plan:order.plan||"",public_url:site.published?`${URL}/functions/v1/hyper-endpoint?site=${encodeURIComponent(site.slug)}`:null}})};
}

async function adminSetSiteLive(body:any){
 const slug=String(body.site_slug||"").trim();
 if(!slug||typeof body.published!=="boolean")throw new Error("Website અને Live સ્થિતિ પસંદ કરો.");
 const {data:site,error}=await db.from("public_sites").select("slug,order_id").eq("slug",slug).not("order_id","is",null).maybeSingle();
 if(error||!site)throw new Error("આ Customer Website મળી નથી.");
 if(body.published===true){
  const {data:order,error:orderError}=await db.from("orders").select("status,access_expires_at").eq("id",site.order_id).maybeSingle();
  if(orderError||!order||order.status!=="approved")throw new Error("મંજૂર થયેલો Customer Order જરૂરી છે.");
  if(!order.access_expires_at||new Date(order.access_expires_at).getTime()<Date.now())throw new Error("Customer Planની અવધિ પૂરી થઈ ગઈ છે.");
 }
 const {error:updateError}=await db.from("public_sites").update({published:body.published,expires_at:null,updated_at:new Date().toISOString()}).eq("slug",slug).not("order_id","is",null);
 if(updateError)throw new Error("Customer Website Live સ્થિતિ બદલી શકાઈ નથી.");
 return {success:true,published:body.published,slug};
}

async function adminHideOrder(body:any){
 const id=Number(body.order_id);
 if(!Number.isInteger(id)||id<=0)throw new Error("યોગ્ય Order ID આપો.");
 const {data:order,error}=await db.from("orders").select("id,status").eq("id",id).maybeSingle();
 if(error||!order)throw new Error("Order મળ્યો નથી.");
 if(order.status==="pending")throw new Error("Pending Order Dashboardમાંથી દૂર કરી શકાતો નથી.");
 const {error:updateError}=await db.from("orders").update({dashboard_hidden:true}).eq("id",id);
 if(updateError)throw new Error("Order Dashboardમાંથી દૂર થઈ શક્યો નથી.");
 return {success:true,hidden:true,order_id:id};
}

async function adminUnpublishCustomerSite(body:any){
 const slug=String(body.site_slug||"").trim();
 if(!slug)throw new Error("Customer Website પસંદ કરો.");
 const {data:site,error}=await db.from("public_sites").select("slug,order_id,published").eq("slug",slug).not("order_id","is",null).maybeSingle();
 if(error||!site)throw new Error("આ Customer Website મળી નથી.");
 const {error:updateError}=await db.from("public_sites").update({published:false,expires_at:null,updated_at:new Date().toISOString()}).eq("slug",slug).not("order_id","is",null);
 if(updateError)throw new Error("Customer Website Live બંધ થઈ નથી.");
 return {success:true,published:false,slug};
}

async function ownerListSites(){
 const {data,error}=await db.from("public_sites").select("slug,business_name,category,published,created_at,updated_at").is("order_id",null).order("created_at",{ascending:false}).limit(200);
 if(error)throw new Error("Owner Websites ની યાદી લાવી શકાયી નથી.");
 return {sites:(data||[]).map((site:any)=>({...site,public_url:site.published?`${URL}/functions/v1/hyper-endpoint?site=${encodeURIComponent(site.slug)}`:null}))};
}

async function ownerUnpublishSite(body:any,req:Request){
 await getAdmin(req);
 const slug=String(body.site_slug||"").trim();
 if(!slug)throw new Error("Owner Live Website પસંદ કરો.");
 const {data:site,error}=await db.from("public_sites").select("slug,order_id,published").eq("slug",slug).is("order_id",null).maybeSingle();
 if(error||!site)throw new Error("આ Owner Website મળી નથી.");
 const {error:updateError}=await db.from("public_sites").update({published:false,expires_at:null,updated_at:new Date().toISOString()}).eq("slug",slug).is("order_id",null);
 if(updateError)throw new Error("Owner Website Live બંધ થઈ નથી.");
 return {success:true,published:false,slug};
}

async function customerRevise(body:any){
 const token=String(body.access_token||"");if(!uuid(token))throw new Error("Valid access token required.");
 const {data:order,error}=await db.from("orders").select("*").eq("access_token",token).eq("status","approved").maybeSingle();if(error||!order||!order.access_expires_at||new Date(order.access_expires_at).getTime()<Date.now())throw new Error("Approved active order required.");
 const slug=String(body.site_slug||"");const change=String(body.change_request||"").trim();if(!slug||change.length<5||change.length>2000)throw new Error("Enter website changes (5 to 2000 characters).");
 const {data:site,error:siteError}=await db.from("public_sites").select("*").eq("slug",slug).eq("order_id",order.id).maybeSingle();if(siteError||!site)throw new Error("Website not found for this order.");
 const revised=await reviseHTML(site.html,change,site.business_name,site.category||"Business",String(body.language||order.language||"English"),site.template_id||null);
 const html=order.plan==="Ad-Free"?stripCreatorCredit(revised):addCreatorCredit(revised);
 const {error:updateError}=await db.from("public_sites").update({html,published:false,expires_at:null,updated_at:new Date().toISOString()}).eq("slug",slug).eq("order_id",order.id);if(updateError)throw new Error("Could not save website changes.");
 return {success:true,html,slug,republish_required:true};
}
async function checkServiceStatus(body:any){
 const orderId=Number(body.order_id);const mobile=String(body.mobile||"").trim();
 if(!Number.isSafeInteger(orderId)||orderId<=0||!/^\d{10}$/.test(mobile))throw new Error("Order ID અને 10-digit mobile number જરૂરી છે.");
 const {data:order,error}=await db.from("orders").select("id,mobile").eq("id",orderId).eq("mobile",mobile).maybeSingle();
 if(error||!order)throw new Error("Order not found. Order ID અને mobile number તપાસો.");
 const {data:sites}=await db.from("public_sites").select("slug,business_name,published,expires_at").eq("order_id",orderId).order("created_at",{ascending:false}).limit(10);
 return {sites:(sites||[]).map((s:any)=>({...s,public_url:s.published?`${URL}/functions/v1/hyper-endpoint?site=${encodeURIComponent(s.slug)}`:null}))};
}
async function getCustomerSite(body:any){
  const token=String(body.access_token||"");
  if(!uuid(token))throw new Error("Valid access token required.");
  const {data:order,error}=await db.from("orders").select("id,access_expires_at").eq("access_token",token).eq("status","approved").maybeSingle();
  if(error||!order)throw new Error("Approved order required.");
  if(!order.access_expires_at||new Date(order.access_expires_at).getTime()<Date.now())throw new Error("Your plan has expired.");
  const {data:site,error:siteError}=await db.from("public_sites").select("slug,html,published").eq("order_id",order.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(siteError)throw new Error("Could not load your saved website.");
  if(!site)return {exists:false};
  return {exists:true,slug:site.slug,html:site.html,published:Boolean(site.published),public_url:site.published?`${URL}/functions/v1/hyper-endpoint?site=${encodeURIComponent(site.slug)}`:null};
}

async function customerGenerate(body: any) {
  const token = String(body.access_token || "");
  if (!uuid(token)) throw new Error("Valid access token required.");

  const { data: order, error } = await db
    .from("orders")
    .select("*")
    .eq("access_token", token)
    .eq("status", "approved")
    .maybeSingle();

  if (error || !order) throw new Error("Access token is invalid or not approved.");

  if (!order.access_expires_at ||
      new Date(order.access_expires_at).getTime() < Date.now()) {
    throw new Error("Your plan has expired.");
  }

  if (order.build_used) throw new Error("Website building already used for this order.");
  const templateId = String(body.template_id || "");
  if (!/^(basic-1|premium-[1-2])$/.test(templateId)) throw new Error("Choose a valid design template.");
  if (order.selected_design && templateId !== order.selected_design) throw new Error("Use the design selected with your order.");
  if (templateId.startsWith("premium-") && !order.premium_design_approved) throw new Error("Premium design payment is not approved.");

  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const { count, error: countError } = await db
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("mobile", order.mobile)
    .eq("build_used", true)
    .gte("created_at", start.toISOString());

  if (countError) throw new Error("Could not check daily build limit.");
  if ((count || 0) >= 1) throw new Error("Daily website building limit reached.");

  const generated = await generateHTML(
    String(body.business_name || order.business_name || "My Website"),
    String(body.website_idea || order.website_idea || ""),
    String(body.category || order.category || "Business"),
    String(body.language || order.language || "English"),
    templateId,
    Object.fromEntries(["mobile","email","whatsapp","address","instagram","other"].map((key) => [key, String(body.contact_details?.[key] || "").trim().slice(0, 240)])),
    { name: String(body.custom_details?.name || "").trim().slice(0, 100), text: String(body.custom_details?.text || "").trim().slice(0, 1500) }
  );
  const html = order.plan === "Ultra Pro" ? stripCreatorCredit(generated) : addCreatorCredit(generated);

  const business = String(body.business_name || order.business_name || "My Website");
  const category = String(body.category || order.category || "Business");

  const saved = await saveSite(html, business, category, order.id, templateId, false);

  const { error: updateError } = await db
    .from("orders")
    .update({ build_used: true })
    .eq("id", order.id)
    .eq("build_used", false);

  if (updateError) throw new Error("Could not update build status.");

  return { success: true, html, ...saved };
}

async function demoGenerate(body) {
  const demoId = String(body.demo_id || "");
  if (!uuid(demoId)) throw new Error("Valid demo ID required.");
  const business = String(body.business_name || "").trim().slice(0, 80);
  const idea = String(body.website_idea || "").trim().slice(0, 1200);
  const category = String(body.category || "Business").trim().slice(0, 60);
  const language = String(body.language || "English").trim().slice(0, 20);
  if (!business || !idea) throw new Error("Website name and idea are required.");
  const { error: reserveError } = await db.from("demo_usage").insert({ demo_id: demoId });
  if (reserveError) throw new Error("આ Demo ID પહેલેથી વપરાઈ ગયો છે. Demo માત્ર એક વાર મળે છે.");
  try {
    const html = await generateHTML(business, idea, category, language, "basic-1");
    return { success: true, html, demo: true, read_only: true };
  } catch (error) {
    await db.from("demo_usage").delete().eq("demo_id", demoId);
    throw error;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    if (req.method === "GET") {
      const slug = new URL(req.url).searchParams.get("site");
      if (!slug) return new Response("M.V. SMART WORK", { headers: cors });

      const { data, error } = await db
        .from("public_sites")
        .select("html,order_id")
        .eq("slug", slug)
        .eq("published", true)
        .or("expires_at.is.null,expires_at.gt." + new Date().toISOString())
        .maybeSingle();

      if (error || !data) {
        return new Response("Website not found", {
          status: 404,
          headers: cors
        });
      }

      const { data: order } = await db.from("orders").select("plan").eq("id", data.order_id).maybeSingle();
      if (order?.plan === "Ad-Free") {
        return new Response(stripCreatorCredit(data.html), {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src https: data:; script-src 'none'; style-src 'unsafe-inline' https:; img-src https: data:; frame-ancestors *"
          }
        });
      }
      const promoted = addHouseAds(data.html);
      return new Response(promoted.html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src https: data:; script-src 'nonce-" + promoted.nonce + "'; style-src 'unsafe-inline' https:; img-src https: data:; frame-ancestors *"
        }
      });
    }

    if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);

    const body = await req.json();
    const action = String(body.action || "");

    if (action === "demo_generate") return reply(await demoGenerate(body));

    if (action === "create_order") {
      return reply(await createOrder(body));
    }

    if (action === "search_sites") {
      const query = String(body.query || "").trim().slice(0, 80);

      let request = db.from("public_sites")
        .select("slug,business_name,category,created_at")
        .eq("published", true)
        .order("created_at", { ascending: false })
        .limit(50);

      if (query) {
        request = request.ilike("business_name", `%${query}%`);
      }

      const { data, error } = await request;
      if (error) throw new Error("Website search failed.");

      return reply({
        sites: (data || []).map(site => ({
          ...site,
          public_url: `${URL}/functions/v1/hyper-endpoint?site=${encodeURIComponent(site.slug)}`
        }))
      });
    }

    if (action === "check_order_status") {
      const orderId = Number(body.order_id);
      const mobile = String(body.mobile || "").trim();
      if (!Number.isSafeInteger(orderId) || orderId <= 0 || !/^\d{10}$/.test(mobile)) {
        throw new Error("Enter a valid Order ID and 10-digit mobile number.");
      }

      const { data: order, error } = await db
        .from("orders")
        .select("id,plan,amount,status,mobile,customer_email,access_token,access_expires_at,premium_design_approved,selected_design")
        .eq("id", orderId)
        .eq("mobile", mobile)
        .maybeSingle();

      if (error || !order) {
        throw new Error("Order not found. Check the Order ID and email.");
      }

      return reply({
        success: true,
        order_id: order.id,
        plan: order.plan,
        amount: order.amount,
        status: order.status,
        premium_design_approved: Boolean(order.premium_design_approved),
        selected_design: order.selected_design,
        access_token: order.status === "approved" ? order.access_token : null,
        expires_at: order.status === "approved" ? order.access_expires_at : null
      });
    }

    if (action === "admin_list_orders") {
      await getAdmin(req);
      return reply(await listOrders());
    }

    if (action === "admin_decision") {
      await getAdmin(req);
      return reply(await decideOrder(body));
    }
    if (action === "publish_site") return reply(await publishCustomerSite(body, req));
    if (action === "unpublish_customer_site") return reply(await unpublishCustomerSite(body, req));
    if (action === "owner_unpublish_site") return reply(await ownerUnpublishSite(body, req));
    if (action === "admin_unpublish_customer_site") { await getAdmin(req); return reply(await adminUnpublishCustomerSite(body)); }
    if (action === "admin_set_site_live") { await getAdmin(req); return reply(await adminSetSiteLive(body)); }
    if (action === "admin_hide_order") { await getAdmin(req); return reply(await adminHideOrder(body)); }
    if (action === "owner_list_sites") { await getAdmin(req); return reply(await ownerListSites()); }
    if (action === "admin_list_customer_sites") { await getAdmin(req); return reply(await adminListCustomerSites()); }
    if (action === "check_service_status") return reply(await checkServiceStatus(body));
    if (action === "revise_website") return reply(await customerRevise({...body,access_token:(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"")}));
    if (action === "create_service_payment") return reply(await createServicePayment(body));
    if (action === "admin_list_service_payments") { await getAdmin(req); return reply(await listServicePayments()); }
    if (action === "admin_service_decision") { await getAdmin(req); return reply(await decideServicePayment(body)); }

    if (action === "get_customer_site") {
      return reply(await getCustomerSite({
        ...body,
        access_token: (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "")
      }));
    }

    if (action === "generate_website") {
      return reply(await customerGenerate({
        ...body,
        access_token: (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "")
      }));
    }

    if (action === "owner_generate") {
      await getAdmin(req);

      const business = String(body.business_name || "").trim();
      const idea = String(body.website_idea || "").trim();

      if (!business || !idea) {
        throw new Error("Website name and idea are required.");
      }

      const html = await generateHTML(
        business,
        idea,
        String(body.category || "Business"),
        String(body.language || "English")
      );

      const saved = await saveSite(html, business, String(body.category || "Business"), null, null, true);

      return reply({ success: true, html, ...saved, owner_free: true });
    }

    return reply({ error: "Unknown action." }, 400);

  } catch (error) {
    console.error("Function error:", error);
    const message = error instanceof Error ? error.message : "Unexpected server error";
    return reply({ error: message }, 400);
  }
});
