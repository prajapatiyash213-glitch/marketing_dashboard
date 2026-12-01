/**
 * Live Data Sync Service for `sales` CRM repository
 * Repo: https://github.com/prajapatiyash213-glitch/sales
 * Live App: https://sales-hazel-ten.vercel.app
 *
 * Resilient multi-tier sync:
 * 1. Primary: Local dev proxy or Vercel serverless `/api/sales-leads`
 * 2. Fallback: Live sales backend `https://sales-hazel-ten.vercel.app/api/sales-leads`
 */

const FALLBACK_ENDPOINT = "https://sales-hazel-ten.vercel.app/api/sales-leads";
const LEAD_META_KEY = "sales_lead_metadata_cache_v1";

export function isValidContactNo(val) {
  if (!val) return false;
  const s = String(val).trim();
  if (s.includes('@')) return false;
  if (/^[a-f0-9]{16,}$/i.test(s.replace(/\s+/g, ''))) return false;
  if (!/\d/.test(s)) return false;
  const letters = (s.match(/[a-zA-Z]/g) || []).length;
  const digits = (s.match(/\d/g) || []).length;
  if (letters > digits) return false;
  return true;
}

export function getLeadMetadataCache() {
  if (typeof window === "undefined" || !window.localStorage) return {};
  try {
    const raw = localStorage.getItem(LEAD_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    let dirty = false;
    for (const key of Object.keys(parsed)) {
      if (parsed[key]?.contactNo && !isValidContactNo(parsed[key].contactNo)) {
        delete parsed[key].contactNo;
        dirty = true;
      }
      if (parsed[key]?.contact_no && !isValidContactNo(parsed[key].contact_no)) {
        delete parsed[key].contact_no;
        dirty = true;
      }
      if (parsed[key]?.mobilePhone && !isValidContactNo(parsed[key].mobilePhone)) {
        delete parsed[key].mobilePhone;
        dirty = true;
      }
      if (parsed[key]?.mobile_phone && !isValidContactNo(parsed[key].mobile_phone)) {
        delete parsed[key].mobile_phone;
        dirty = true;
      }
      if (parsed[key]?.corporatePhone && !isValidContactNo(parsed[key].corporatePhone)) {
        delete parsed[key].corporatePhone;
        dirty = true;
      }
      if (parsed[key]?.corporate_phone && !isValidContactNo(parsed[key].corporate_phone)) {
        delete parsed[key].corporate_phone;
        dirty = true;
      }
    }
    if (dirty) {
      localStorage.setItem(LEAD_META_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return {};
  }
}

export function saveLeadMetadata(idOrEmail, meta) {
  if (typeof window === "undefined" || !window.localStorage || !idOrEmail) return;
  try {
    const cache = getLeadMetadataCache();
    cache[idOrEmail] = { ...(cache[idOrEmail] || {}), ...meta };
    localStorage.setItem(LEAD_META_KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn("[SalesSync] Failed to persist lead metadata:", e);
  }
}

function getEndpointUrl() {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/api/sales-leads`;
  }
  return "http://localhost:5173/api/sales-leads";
}

function sanitizeLeadPatch(patchObj) {
  const clean = { ...patchObj };
  if ('connect_date' in clean && !clean.connect_date) clean.connect_date = null;
  if ('followup2_date' in clean && !clean.followup2_date) clean.followup2_date = null;
  if ('lead_date' in clean && !clean.lead_date) clean.lead_date = new Date().toISOString().split('T')[0];
  return clean;
}

async function requestSalesApi(options = {}) {
  const primaryUrl = getEndpointUrl();

  try {
    const res = await fetch(primaryUrl, options);
    const contentType = res.headers.get("content-type") || "";

    if (res.ok && contentType.includes("application/json")) {
      return await res.json();
    }

    // If primary returned HTML (e.g. rewrite to index.html) or error, try fallback
    console.warn(`[SalesSync] Primary endpoint returned status ${res.status} (${contentType}), trying fallback...`);
    const fbRes = await fetch(FALLBACK_ENDPOINT, options);
    if (!fbRes.ok) throw new Error(`HTTP ${fbRes.status}: ${fbRes.statusText}`);
    return await fbRes.json();
  } catch (err) {
    // If primary failed on network, try fallback
    try {
      console.warn("[SalesSync] Primary fetch failed, attempting fallback:", FALLBACK_ENDPOINT);
      const fbRes = await fetch(FALLBACK_ENDPOINT, options);
      if (fbRes.ok) return await fbRes.json();
    } catch {
      // ignore fallback error and throw original or fallback error
    }
    throw err;
  }
}

export function extractCompanyFromEmail(email) {
  if (!email || !email.includes('@')) return '';
  const domain = email.split('@')[1] || '';
  const namePart = domain.split('.')[0] || '';
  if (!namePart || ['gmail', 'yahoo', 'hotmail', 'outlook', 'icloud', 'proton', 'aol', 'zoho', 'rediffmail'].includes(namePart.toLowerCase())) {
    return '';
  }
  return namePart.charAt(0).toUpperCase() + namePart.slice(1);
}

export function displayCompany(row) {
  if (row.company && row.company.trim()) return row.company.trim();
  return '—';
}

function decodeLeadComments(rawComments) {
  if (!rawComments) return { comments: "", meta: {} };
  const match = String(rawComments).match(/<!--lead-meta:([\s\S]*?)-->/);
  let meta = {};
  if (match && match[1]) {
    try {
      meta = JSON.parse(match[1]);
    } catch {
      // ignore malformed metadata
    }
  }
  const comments = String(rawComments).replace(/<!--lead-meta:[\s\S]*?-->/g, "").trim();
  return { comments, meta };
}

function mapRowToLead(row, profilesMap = {}) {
  const metaCache = getLeadMetadataCache();
  const cached = metaCache[row.id] || metaCache[row.email] || (row.email ? metaCache[row.email.toLowerCase()] : {}) || {};
  const { comments: cleanComments, meta: commentMeta } = decodeLeadComments(row.comments);

  const hasExplicitSplit =
    'mobile_phone' in commentMeta ||
    'corporate_phone' in commentMeta ||
    Boolean(row.mobile_phone || row.mobilePhone || row.corporate_phone || row.corporatePhone || cached.mobilePhone || cached.mobile_phone || cached.corporatePhone || cached.corporate_phone);

  const rawMobile = row.mobile_phone || row.mobilePhone || row['Mobile Phone'] || row.mobile || commentMeta.mobile_phone || cached.mobilePhone || cached.mobile_phone || '';
  const rawCorporate = row.corporate_phone || row.corporatePhone || row['Corporate Phone'] || row['Corporate Phone Number'] || row['Corp Phone'] || row.work_phone || commentMeta.corporate_phone || cached.corporatePhone || cached.corporate_phone || '';
  const rawLegacy = row.contact_no || row.contactNo || row['Contact No.'] || row['Contact No'] || row['Contact Number'] || row.phone || commentMeta.contact_no || cached.contactNo || cached.contact_no || '';

  let mobilePhone = isValidContactNo(rawMobile) ? rawMobile : '';
  const corporatePhone = isValidContactNo(rawCorporate) ? rawCorporate : '';
  const legacyContactNo = isValidContactNo(rawLegacy) ? rawLegacy : '';

  if (!hasExplicitSplit && !mobilePhone && !corporatePhone && legacyContactNo) {
    mobilePhone = legacyContactNo;
  }

  return {
    id: row.id,
    firstName: row.first_name || row.firstName || commentMeta.first_name || cached.firstName || "",
    lastName: row.last_name || row.lastName || commentMeta.last_name || cached.lastName || "",
    designation: row.designation || row.title || row.job_title || row.role || commentMeta.designation || cached.designation || "",
    mobilePhone,
    corporatePhone,
    contactNo: mobilePhone || corporatePhone || legacyContactNo,
    email: row.email || "",
    company: row.company || displayCompany(row) || cached.company || "",
    brand: row.brand || "Tecnoprism",
    owner: profilesMap[row.owner_id] || (row.owner_id === "5a94425d-b626-417c-a373-f9fa2ff0fdb0" ? "shashank Jha" : "Yash Prajapati"),
    owner_id: row.owner_id || "e1914945-b140-46b6-b13d-82b45f053f24",
    leadDate: row.lead_date || row.created_at?.split("T")[0] || "",
    leadSource: row.lead_source || "Inbound - Referral",
    leadStage: row.lead_stage || "Discovery",
    dateOfConnect: row.connect_date || row.date_of_connect || "",
    comments: cleanComments,
    followup2Date: row.followup2_date || "",
    followup2Comments: row.followup2_comments || "",
    leadStatus: row.lead_status || "New",
    created_at: row.created_at
  };
}

/**
 * Fetch all user profiles from API/Supabase to resolve owner_id to full names
 */
export async function fetchProfilesMap() {
  try {
    const data = await requestSalesApi({
      headers: { "Content-Type": "application/json" }
    });
    const profiles = data.profiles || [];
    const map = {};
    profiles.forEach(p => {
      if (p.id) {
        map[p.id] = p.full_name || p.email || "Yash Prajapati";
      }
    });
    return map;
  } catch (err) {
    console.warn("[SalesSync] Profiles fetch error:", err);
    return {};
  }
}

/**
 * Fetch all leads from backend
 */
export async function fetchLiveLeads(profilesMap = {}) {
  try {
    const data = await requestSalesApi({
      headers: { "Content-Type": "application/json" }
    });
    const rows = data.leads || [];

    if (data.profiles && Array.isArray(data.profiles)) {
      data.profiles.forEach(p => {
        if (p.id) profilesMap[p.id] = p.full_name || p.email || "Yash Prajapati";
      });
    }

    console.log(`[SalesSync] Successfully fetched ${rows.length} live leads.`);
    return rows.map(row => mapRowToLead(row, profilesMap));
  } catch (err) {
    console.error("[SalesSync] Live leads fetch error:", err);
    throw err;
  }
}

/**
 * Create a new lead on backend
 */
export async function createLiveLead(leadData) {
  try {
    if (leadData.id || leadData.email) {
      saveLeadMetadata(leadData.id || leadData.email, {
        firstName: leadData.firstName || "",
        lastName: leadData.lastName || "",
        designation: leadData.designation || "",
        mobilePhone: leadData.mobilePhone || "",
        corporatePhone: leadData.corporatePhone || "",
        contactNo: leadData.mobilePhone || leadData.corporatePhone || leadData.contactNo || "",
        company: leadData.company || ""
      });
    }

    const payload = sanitizeLeadPatch({
      first_name: leadData.firstName || "",
      last_name: leadData.lastName || "",
      designation: leadData.designation || "",
      mobile_phone: leadData.mobilePhone || "",
      corporate_phone: leadData.corporatePhone || "",
      contact_no: leadData.mobilePhone || leadData.corporatePhone || leadData.contactNo || "",
      email: leadData.email ? String(leadData.email).trim().toLowerCase() : "",
      company: leadData.company,
      brand: leadData.brand || "Tecnoprism",
      owner_id: leadData.owner_id || "e1914945-b140-46b6-b13d-82b45f053f24",
      lead_date: leadData.leadDate || new Date().toISOString().split("T")[0],
      lead_source: leadData.leadSource || "Inbound - Referral",
      lead_stage: leadData.leadStage || "Discovery",
      connect_date: leadData.dateOfConnect || null,
      comments: leadData.comments || null,
      followup2_date: leadData.followup2Date || null,
      followup2_comments: leadData.followup2Comments || null,
      lead_status: leadData.leadStatus || "New"
    });

    const data = await requestSalesApi({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (data?.lead?.id) {
      saveLeadMetadata(data.lead.id, {
        firstName: leadData.firstName || "",
        lastName: leadData.lastName || "",
        designation: leadData.designation || "",
        mobilePhone: leadData.mobilePhone || "",
        corporatePhone: leadData.corporatePhone || "",
        contactNo: leadData.mobilePhone || leadData.corporatePhone || leadData.contactNo || "",
        company: leadData.company || ""
      });
    }

    return data.lead || null;
  } catch (err) {
    console.error("[SalesSync] Error creating live lead:", err);
    return null;
  }
}

/**
 * Update lead fields on backend
 */
export async function updateLiveLead(leadId, patchObj) {
  try {
    if (patchObj.firstName !== undefined || patchObj.lastName !== undefined || patchObj.designation !== undefined || patchObj.mobilePhone !== undefined || patchObj.corporatePhone !== undefined || patchObj.contactNo !== undefined || patchObj.company !== undefined) {
      saveLeadMetadata(leadId, {
        ...(patchObj.firstName !== undefined ? { firstName: patchObj.firstName } : {}),
        ...(patchObj.lastName !== undefined ? { lastName: patchObj.lastName } : {}),
        ...(patchObj.designation !== undefined ? { designation: patchObj.designation } : {}),
        ...(patchObj.mobilePhone !== undefined ? { mobilePhone: patchObj.mobilePhone } : {}),
        ...(patchObj.corporatePhone !== undefined ? { corporatePhone: patchObj.corporatePhone } : {}),
        ...(patchObj.contactNo !== undefined ? { contactNo: patchObj.contactNo } : {}),
        ...(patchObj.company !== undefined ? { company: patchObj.company } : {})
      });
    }

    const sanitized = sanitizeLeadPatch({
      ...patchObj,
      ...(patchObj.firstName !== undefined ? { first_name: patchObj.firstName } : {}),
      ...(patchObj.lastName !== undefined ? { last_name: patchObj.lastName } : {}),
      ...(patchObj.designation !== undefined ? { designation: patchObj.designation } : {}),
      ...(patchObj.mobilePhone !== undefined ? { mobile_phone: patchObj.mobilePhone } : {}),
      ...(patchObj.corporatePhone !== undefined ? { corporate_phone: patchObj.corporatePhone } : {}),
      ...(patchObj.contactNo !== undefined ? { contact_no: patchObj.contactNo } : {})
    });
    const data = await requestSalesApi({
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: leadId, patch: sanitized })
    });
    return !!data.success;
  } catch (err) {
    console.error("[SalesSync] Error updating lead on backend:", err);
    return false;
  }
}

/**
 * Delete a single lead from live backend (Admin only)
 */
export async function deleteLiveLead(leadId) {
  try {
    const data = await requestSalesApi({
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: leadId })
    });
    if (typeof window !== "undefined" && window.localStorage) {
      try {
        const raw = localStorage.getItem(LEAD_META_KEY);
        if (raw) {
          const cache = JSON.parse(raw);
          delete cache[leadId];
          localStorage.setItem(LEAD_META_KEY, JSON.stringify(cache));
        }
      } catch {}
    }
    return !!data?.success;
  } catch (err) {
    console.error("[SalesSync] Error deleting lead:", err);
    return false;
  }
}

/**
 * Bulk delete multiple leads from live backend (Admin only)
 */
export async function deleteLiveLeads(ids) {
  try {
    const data = await requestSalesApi({
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids })
    });
    if (typeof window !== "undefined" && window.localStorage) {
      try {
        const raw = localStorage.getItem(LEAD_META_KEY);
        if (raw) {
          const cache = JSON.parse(raw);
          ids.forEach(id => delete cache[id]);
          localStorage.setItem(LEAD_META_KEY, JSON.stringify(cache));
        }
      } catch {}
    }
    return !!data?.success;
  } catch (err) {
    console.error("[SalesSync] Error bulk deleting leads:", err);
    return false;
  }
}

/**
 * Permanently delete all leads from live backend (Admin only)
 */
export async function clearAllLiveLeads() {
  try {
    const data = await requestSalesApi({
      method: "DELETE"
    });
    if (typeof window !== "undefined" && window.localStorage) {
      localStorage.removeItem(LEAD_META_KEY);
      localStorage.removeItem("last_uploaded_sales_lead_file");
    }
    return !!data?.success;
  } catch (err) {
    console.error("[SalesSync] Error clearing live leads:", err);
    return false;
  }
}
