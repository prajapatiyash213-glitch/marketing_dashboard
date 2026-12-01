import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { fetchProfilesMap, fetchLiveLeads, createLiveLead, updateLiveLead, deleteLiveLead, deleteLiveLeads, clearAllLiveLeads } from '../lib/salesSync.js';
import { useAuth } from '../auth/AuthContext.jsx';

export const SOURCES_OPTIONS = [
  "Inbound - Referral",
  "Inbound - Forms",
  "Inbound - Visitors",
  "Outbound - Cold",
  "Inbound - Drop-Offs",
  "Events - Imagine",
  "Events - CFO",
  "Apollo",
  "Apollo WV",
  "Solution - Smart Procure",
  "Solution - Plantflow",
  "Solution - Sales",
  "Outbound",
  "Inbound"
];

export const STATUSES_OPTIONS = [
  "New",
  "Attempted to Contact",
  "Contacted",
  "Demo Scheduled",
  "Prospect (Meeting/Demo done)",
  "Junk Lead",
  "Postponed",
  "Nurture",
  "Opportunity"
];

export const STAGES_OPTIONS = [
  "Discovery",
  "Qualified",
  "Opportunity",
  "Pilot/POC",
  "Proposal",
  "Value Negotiation",
  "Closed Lost",
  "Closed Won",
  "Client"
];

function formatDisplayDate(dateStr) {
  if (!dateStr) return '—';
  if (/[a-zA-Z]/.test(dateStr)) return dateStr;
  const parts = String(dateStr).split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const d = new Date(year, month, day);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  }
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  return dateStr;
}

// Sample default leads matching CRM reference (with real Supabase UUIDs)
const INITIAL_LEADS = [
  {
    id: 'e6ee692a-fdba-4681-a099-842545b7ef79',
    firstName: 'Om',
    lastName: 'Sharma',
    designation: 'VP of Procurement',
    mobilePhone: '+91 98765 43210',
    corporatePhone: '',
    contactNo: '+91 98765 43210',
    company: 'adani',
    email: 'om@adani.com',
    brand: 'Tecnoprism',
    owner: 'shashank Jha',
    owner_id: '5a94425d-b626-417c-a373-f9fa2ff0fdb0',
    leadDate: '2026-10-12',
    leadSource: 'Inbound - Forms',
    leadStage: 'Discovery',
    dateOfConnect: '',
    comments: '',
    followup2Date: '',
    followup2Comments: '',
    leadStatus: 'New'
  },
  {
    id: 'd11c4d3d-8daf-4f27-b55a-90866e6486a2',
    firstName: 'Niti',
    lastName: 'Tata',
    designation: 'Director of Technology',
    mobilePhone: '+91 98111 22334',
    corporatePhone: '',
    contactNo: '+91 98111 22334',
    company: 'tata',
    email: 'niti@tata.com',
    brand: 'Tecnoprism',
    owner: 'Yash Prajapati',
    owner_id: 'e1914945-b140-46b6-b13d-82b45f053f24',
    leadDate: '2026-10-09',
    leadSource: 'Events - CFO',
    leadStage: 'Discovery',
    dateOfConnect: '',
    comments: 'Test comment',
    followup2Date: '',
    followup2Comments: '',
    leadStatus: 'New'
  },
  {
    id: 'ee56e5a6-1601-49c8-a653-972b4af87262',
    firstName: 'Sarah',
    lastName: 'Jenkins',
    designation: 'Head of Sales Operations',
    mobilePhone: '',
    corporatePhone: '+1 555-019-2834',
    contactNo: '+1 555-019-2834',
    company: 'Globex',
    email: 'sales@globex.com',
    brand: 'AutomationCOE',
    owner: 'Yash Prajapati',
    owner_id: 'e1914945-b140-46b6-b13d-82b45f053f24',
    leadDate: '2026-09-30',
    leadSource: 'Inbound - Drop-Offs',
    leadStage: 'Qualified',
    dateOfConnect: '',
    comments: 'Inbound lead from LinkedIn campaign.',
    followup2Date: '',
    followup2Comments: '',
    leadStatus: 'Contacted'
  },
  {
    id: '4d707116-20af-4b37-9d57-1dc49f7ed457',
    firstName: 'Miles',
    lastName: 'Dyson',
    designation: 'Chief Technology Officer',
    mobilePhone: '',
    corporatePhone: '+1 555-482-9901',
    contactNo: '+1 555-482-9901',
    company: 'Cyberdyne',
    email: 'info@cyberdyne.org',
    brand: 'Tecnoprism',
    owner: 'Yash Prajapati',
    owner_id: 'e1914945-b140-46b6-b13d-82b45f053f24',
    leadDate: '2026-09-30',
    leadSource: 'Events - CFO',
    leadStage: 'Discovery',
    dateOfConnect: '',
    comments: 'Discussing tier 2 discount.',
    followup2Date: '',
    followup2Comments: '',
    leadStatus: 'Attempted to Contact'
  },
  {
    id: '1cac93ac-ca6f-4d6d-a6a2-e12df58c6618',
    firstName: 'Alexander',
    lastName: 'Hayes',
    designation: 'VP of Digital Strategy',
    mobilePhone: '',
    corporatePhone: '+1 555-732-4412',
    contactNo: '+1 555-732-4412',
    company: 'Vertex',
    email: 'support@vertex.com',
    brand: 'Tecnoprism',
    owner: 'Yash Prajapati',
    owner_id: 'e1914945-b140-46b6-b13d-82b45f053f24',
    leadDate: '2026-09-30',
    leadSource: 'Outbound',
    leadStage: 'Discovery',
    dateOfConnect: '',
    comments: 'Closed annual subscription contract.',
    followup2Date: '',
    followup2Comments: '',
    leadStatus: 'New'
  }
];

const INITIAL_PROFILES_MAP = {
  'e1914945-b140-46b6-b13d-82b45f053f24': 'Yash Prajapati',
  '7f326b7f-20f7-4ca7-a9e6-af2a324c8dcf': 'Pinali Timba',
  '5a94425d-b626-417c-a373-f9fa2ff0fdb0': 'shashank Jha'
};

const cleanStr = (v) => {
  if (v === undefined || v === null) return '';
  const s = String(v).trim();
  if (s.toLowerCase() === 'undefined' || s.toLowerCase() === 'null') return '';
  return s;
};

const normKey = (k) => k.toLowerCase().replace(/[^a-z0-9]/g, '');

const isValidContactNo = (val) => {
  if (!val) return false;
  const s = String(val).trim();
  // Under NO circumstances should an email or string containing @ be a contact number
  if (s.includes('@')) return false;
  // Hex IDs (like Apollo/MongoDB 16+ hex chars) are IDs, not phone numbers
  if (/^[a-f0-9]{16,}$/i.test(s.replace(/\s+/g, ''))) return false;
  // Must contain at least one digit
  if (!/\d/.test(s)) return false;
  // Must not have more letters than digits
  const letters = (s.match(/[a-zA-Z]/g) || []).length;
  const digits = (s.match(/\d/g) || []).length;
  if (letters > digits) return false;
  return true;
};

const isValidName = (val) => {
  if (!val) return false;
  const s = String(val).trim();
  if (s.includes('@')) return false;
  if (/^(http|https|www\.)/i.test(s)) return false;
  return true;
};

const isValidText = (val) => {
  if (!val) return false;
  const s = String(val).trim();
  if (s.includes('@')) return false;
  return true;
};

const extractField = (row, aliases, options = {}) => {
  const { excludeKeySubstrings = [], validator = (v) => !!v } = options;
  const normAliases = aliases.map(normKey);
  const excludeSubs = excludeKeySubstrings.map(normKey);

  // 1st pass: exact match on normalized key
  // If an exact matching column exists in the row:
  // If it has a valid value, return it.
  // If it is blank/empty, return '' immediately!
  // A column that was explicitly present in Excel but left blank MUST remain blank.
  for (const alias of normAliases) {
    for (const key of Object.keys(row)) {
      const normK = normKey(key);
      if (normK === alias) {
        const val = cleanStr(row[key]);
        if (val && validator(val)) return val;
        return '';
      }
    }
  }

  // 2nd pass: key contains alias (only for specific aliases >= 5 chars, excluding forbidden substrings)
  for (const alias of normAliases) {
    if (alias.length < 5) continue;
    for (const key of Object.keys(row)) {
      const k = normKey(key);
      if (excludeSubs.some(sub => k.includes(sub))) continue;
      if (k.includes(alias)) {
        const val = cleanStr(row[key]);
        if (val && validator(val)) return val;
      }
    }
  }
  return '';
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sanitizeAndExtractEmail = (raw) => {
  if (!raw) return '';
  let str = String(raw).trim();
  str = str.replace(/^mailto:/i, '').replace(/^[<("'`]+|[>)"'`]+$/g, '').trim();
  if (EMAIL_REGEX.test(str)) return str.toLowerCase();
  const m = str.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (m && EMAIL_REGEX.test(m[0])) return m[0].toLowerCase();
  return '';
};

const extractEmailFromRow = (row) => {
  const normAliases = ['email', 'emailid', 'workemail', 'emailaddress', 'leademail'];
  for (const alias of normAliases) {
    for (const key of Object.keys(row)) {
      if (normKey(key) === alias) {
        const em = sanitizeAndExtractEmail(row[key]);
        if (em) return em;
      }
    }
  }
  for (const alias of normAliases) {
    for (const key of Object.keys(row)) {
      const k = normKey(key);
      if (k.includes(alias) && !k.includes('company') && !k.includes('open') && !k.includes('bounce') && !k.includes('status') && !k.includes('source')) {
        const em = sanitizeAndExtractEmail(row[key]);
        if (em) return em;
      }
    }
  }
  return '';
};

export function SalesTeamView() {
  const { user } = useAuth();
  const isAdmin = !user || user.badge === 'Admin' || user.role === 'admin' || (typeof user.role === 'string' && user.role.toLowerCase().includes('admin'));
  const [leads, setLeads] = useState(INITIAL_LEADS);
  const [selectedLeadIds, setSelectedLeadIds] = useState(new Set());
  const [profilesMap, setProfilesMap] = useState(INITIAL_PROFILES_MAP);
  const [syncStatus, setSyncStatus] = useState('syncing');
  const [syncError, setSyncError] = useState(null);
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [designationFilter, setDesignationFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedStage, setSelectedStage] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [overdueFilter, setOverdueFilter] = useState(false);

  const handleBulkDelete = async () => {
    if (!selectedLeadIds.size || !isAdmin) return;
    const count = selectedLeadIds.size;
    if (!confirm(`Are you sure you want to permanently delete the ${count} selected ${count === 1 ? 'lead' : 'leads'}?\n\nThis operation cannot be undone.`)) {
      return;
    }
    const idsArray = Array.from(selectedLeadIds);
    const ok = await deleteLiveLeads(idsArray);
    if (ok) {
      const deletedSet = new Set(idsArray);
      setLeads(prev => prev.filter(l => !deletedSet.has(l.id)));
      setSelectedLeadIds(new Set());
      alert(`Successfully deleted ${count} leads.`);
    } else {
      alert("Failed to delete leads. Please try again.");
    }
  };

  // Live Supabase Auto-Sync (5s Interval Polling)
  const syncData = async () => {
    try {
      setSyncStatus('syncing');
      let map = profilesMap;
      if (Object.keys(map).length === 0) {
        map = await fetchProfilesMap();
        setProfilesMap(map);
      }
      const liveLeads = await fetchLiveLeads(map);
      if (liveLeads && Array.isArray(liveLeads)) {
        setLeads(prev => {
          if (!prev || prev.length === 0) return liveLeads;
          const newMap = new Map(liveLeads.map(l => [l.id, l]));
          const updated = prev.map(p => newMap.get(p.id) || p);
          const prevIds = new Set(prev.map(p => p.id));
          const brandNew = liveLeads.filter(l => !prevIds.has(l.id));
          return [...brandNew, ...updated];
        });
        setSyncStatus('synced');
        setSyncError(null);
        setLastSyncTime(new Date().toLocaleTimeString());
      } else {
        setSyncStatus('offline');
      }
    } catch (err) {
      console.error("Auto sync error:", err);
      setSyncStatus('offline');
      setSyncError(err.message || 'Failed to fetch from server');
    }
  };

  useEffect(() => {
    syncData();
    const interval = setInterval(syncData, 5000);
    return () => clearInterval(interval);
  }, []);

  // New Lead Form State
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    designation: '',
    mobilePhone: '',
    corporatePhone: '',
    contactNo: '',
    email: '',
    company: '',
    brand: 'Tecnoprism',
    owner: 'Yash Prajapati',
    leadDate: new Date().toISOString().split('T')[0],
    leadSource: 'Inbound - Referral',
    leadStage: 'Discovery',
    dateOfConnect: '',
    comments: '',
    followup2Date: '',
    followup2Comments: '',
    leadStatus: 'New'
  });

  const handleCreateLead = async (e) => {
    e.preventDefault();
    if (!form.email) return;

    // Find matching profile ID for owner
    const matchedProfileId = Object.keys(profilesMap).find(id => profilesMap[id] === form.owner) || "e1914945-b140-46b6-b13d-82b45f053f24";

    const created = await createLiveLead({
      ...form,
      contactNo: form.mobilePhone || form.corporatePhone || '',
      owner_id: matchedProfileId
    });

    if (created) {
      await syncData();
    } else {
      const newLead = {
        id: String(Date.now()),
        ...form,
        contactNo: form.mobilePhone || form.corporatePhone || '',
        company: form.company.trim() || form.email.split('@')[0]
      };
      setLeads([newLead, ...leads]);
    }

    setShowAddModal(false);
    setForm({
      firstName: '',
      lastName: '',
      designation: '',
      mobilePhone: '',
      corporatePhone: '',
      contactNo: '',
      email: '',
      company: '',
      brand: 'Tecnoprism',
      owner: 'Yash Prajapati',
      leadDate: new Date().toISOString().split('T')[0],
      leadSource: 'Inbound - Referral',
      leadStage: 'Discovery',
      dateOfConnect: '',
      comments: '',
      followup2Date: '',
      followup2Comments: '',
      leadStatus: 'New'
    });
  };

  const fileInputRef = useRef(null);
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [pendingImportLeads, setPendingImportLeads] = useState([]);
  const [importSource, setImportSource] = useState('auto');
  const [importCustomSource, setImportCustomSource] = useState('');
  const [importBrand, setImportBrand] = useState('auto');
  const [importOwner, setImportOwner] = useState('auto');
  const [importing, setImporting] = useState(false);

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const json = XLSX.utils.sheet_to_json(worksheet);

      const parsedRows = [];
      for (const row of json) {
        let firstName = extractField(row, ['first name', 'firstname', 'fname', 'first_name', 'given name'], {
          excludeKeySubstrings: ['company', 'brand', 'email', 'mail', 'file', 'sheet', 'user', 'owner', 'account'],
          validator: isValidName
        });
        let lastName = extractField(row, ['last name', 'lastname', 'lname', 'last_name', 'surname'], {
          excludeKeySubstrings: ['company', 'brand', 'email', 'mail', 'file', 'sheet', 'user', 'owner', 'account'],
          validator: isValidName
        });
        if (!firstName && !lastName) {
          const fullName = extractField(row, ['name', 'full name', 'fullname', 'contact name', 'person name', 'lead name'], {
            excludeKeySubstrings: ['company', 'brand', 'email', 'mail', 'file', 'sheet', 'user', 'owner', 'account'],
            validator: isValidName
          });
          if (fullName) {
            const parts = fullName.split(/\s+/);
            firstName = parts[0] || '';
            lastName = parts.slice(1).join(' ') || '';
          }
        }
        const designation = extractField(row, ['designation', 'job title', 'title', 'role', 'position', 'seniority'], {
          excludeKeySubstrings: ['email', 'mail', 'company', 'brand', 'file', 'sheet'],
          validator: isValidText
        });
        const mobilePhone = extractField(row, [
          'mobile phone',
          'mobile no',
          'mobileno',
          'mobile number',
          'mobile',
          'cell phone',
          'cell',
          'personal phone',
          'direct phone',
          'contact no',
          'contact number',
          'contactno',
          'contact#',
          'phone number',
          'phone no',
          'phoneno',
          'phone',
          'telephone'
        ], {
          excludeKeySubstrings: ['corporate', 'corp', 'company', 'office', 'work', 'email', 'mail', 'id', 'name', 'person', 'title', 'brand', 'source', 'stage', 'status', 'url', 'web', 'link'],
          validator: isValidContactNo
        });
        const corporatePhone = extractField(row, [
          'corporate phone',
          'corporate phone number',
          'corporate phone no',
          'corp phone',
          'company phone',
          'office phone',
          'work phone',
          'work direct phone',
          'business phone',
          'landline'
        ], {
          excludeKeySubstrings: ['mobile', 'cell', 'personal', 'email', 'mail', 'id', 'name', 'person', 'title', 'brand', 'source', 'stage', 'status', 'url', 'web', 'link'],
          validator: isValidContactNo
        });
        const validMobile = isValidContactNo(mobilePhone) ? mobilePhone : '';
        const validCorporate = isValidContactNo(corporatePhone) ? corporatePhone : '';
        const contactNo = validMobile || validCorporate || '';
        const cleanEmail = extractEmailFromRow(row);
        const company = extractField(row, ['company', 'company name', 'client', 'account', 'organization'], {
          excludeKeySubstrings: ['email', 'mail', 'user', 'owner', 'contact', 'person', 'phone'],
          validator: isValidText
        });

        if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) continue;

        parsedRows.push({
          firstName: isValidName(firstName) ? firstName : '',
          lastName: isValidName(lastName) ? lastName : '',
          designation: isValidText(designation) ? designation : '',
          mobilePhone: validMobile,
          corporatePhone: validCorporate,
          contactNo,
          email: cleanEmail,
          company: isValidText(company) ? company : '',
          brand: extractField(row, ['brand', 'brand name']) || 'Tecnoprism',
          owner: extractField(row, ['owner', 'ownership', 'owner name', 'sales member']) || 'Yash Prajapati',
          leadDate: extractField(row, ['lead date', 'date']) || new Date().toISOString().split('T')[0],
          leadSource: extractField(row, ['source', 'lead source', 'channel']) || 'Inbound - Referral',
          leadStage: extractField(row, ['stage', 'lead stage']) || 'Discovery',
          dateOfConnect: extractField(row, ['date of connect', 'connect date']) || '',
          comments: extractField(row, ['comments', 'notes', 'comment', 'note', 'lead comment']) || '',
          followup2Date: extractField(row, ['follow-up 2 date', 'followup 2 date']) || '',
          followup2Comments: extractField(row, ['follow-up 2 notes', 'follow-up 2 comments', 'followup 2 comments']) || '',
          leadStatus: extractField(row, ['status', 'lead status', 'current status']) || 'New'
        });
      }

      if (!parsedRows.length) {
        alert("No valid leads with Email found in this file.");
        return;
      }

      setImportFileName(file.name);
      setPendingImportLeads(parsedRows);
      setImportSource('auto');
      setImportCustomSource('');
      setImportBrand('auto');
      setImportOwner('auto');
      setShowImportModal(true);
    } catch (err) {
      console.error("Import parse error:", err);
      alert("Failed to read file: " + err.message);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImportLeads.length || importing) return;
    setImporting(true);
    try {
      setSyncStatus('syncing');
      let insertedCount = 0;
      let skippedCount = 0;
      const seenEmails = new Set();
      const seenPhones = new Set();

      for (const row of pendingImportLeads) {
        const cleanEmail = row.email.trim().toLowerCase();
        const rowPhones = [row.mobilePhone, row.corporatePhone, row.contactNo]
          .map(v => String(v || '').replace(/\D/g, ''))
          .filter(d => d.length >= 10)
          .map(d => d.slice(-10));

        if (seenEmails.has(cleanEmail) || rowPhones.some(ph => seenPhones.has(ph))) {
          skippedCount++;
          continue;
        }

        const existing = leads.find(l => {
          if (l.email && l.email.trim().toLowerCase() === cleanEmail) return true;
          if (rowPhones.length > 0) {
            const leadPhones = [l.mobilePhone, l.corporatePhone, l.contactNo]
              .map(v => String(v || '').replace(/\D/g, ''))
              .filter(d => d.length >= 10)
              .map(d => d.slice(-10));
            if (rowPhones.some(ph => leadPhones.includes(ph))) return true;
          }
          return false;
        });

        if (existing) {
          skippedCount++;
          continue;
        }

        seenEmails.add(cleanEmail);
        rowPhones.forEach(ph => seenPhones.add(ph));

        const finalSource = importSource === 'custom'
          ? (importCustomSource.trim() || row.leadSource)
          : (importSource !== 'auto' ? importSource : row.leadSource);
        const finalBrand = importBrand !== 'auto' ? importBrand : row.brand;
        const finalOwner = importOwner !== 'auto' ? importOwner : row.owner;

        await createLiveLead({
          ...row,
          leadSource: finalSource,
          brand: finalBrand,
          owner: finalOwner
        });
        insertedCount++;
      }

      await syncData();
      setShowImportModal(false);
      setPendingImportLeads([]);
      alert(`Import complete: ${insertedCount} new added, ${skippedCount} duplicate/existing leads kept untouched.`);
    } catch (err) {
      console.error("Import error:", err);
      alert("Failed to import leads: " + err.message);
    } finally {
      setImporting(false);
    }
  };

  const handleUpdateField = async (leadId, patchLocal, patchSupabase) => {
    // 1. Optimistic local update
    setLeads(prev => prev.map(item => item.id === leadId ? { ...item, ...patchLocal } : item));

    // 2. Persist to live Supabase DB & metadata cache
    try {
      const ok = await updateLiveLead(leadId, patchSupabase || patchLocal);
      if (ok) {
        setSyncStatus('synced');
        setSyncError(null);
        setLastSyncTime(new Date().toLocaleTimeString());
      }
    } catch (err) {
      console.error("Failed to update lead:", err);
      setSyncStatus('offline');
      setSyncError(err.message || 'Update failed');
    }
  };

  // Export CSV handler
  const handleExportCsv = () => {
    const headers = [
      "First Name",
      "Last Name",
      "Designation",
      "Mobile Phone",
      "Corporate Phone",
      "Email",
      "Company",
      "Brand",
      "Owner",
      "Lead Date",
      "Source",
      "Stage",
      "Connect Date",
      "Comments",
      "Follow-up 2 Date",
      "Follow-up 2 Notes",
      "Status"
    ];
    const rows = filteredLeads.map(l => [
      `"${(l.firstName || '').replace(/"/g, '""')}"`,
      `"${(l.lastName || '').replace(/"/g, '""')}"`,
      `"${(l.designation || '').replace(/"/g, '""')}"`,
      `"${(l.mobilePhone || '').replace(/"/g, '""')}"`,
      `"${(l.corporatePhone || '').replace(/"/g, '""')}"`,
      `"${l.email || ''}"`,
      `"${(l.company || '').replace(/"/g, '""')}"`,
      `"${l.brand || ''}"`,
      `"${l.owner || ''}"`,
      `"${l.leadDate || ''}"`,
      `"${l.leadSource || ''}"`,
      `"${l.leadStage || ''}"`,
      `"${l.dateOfConnect || ''}"`,
      `"${(l.comments || '').replace(/"/g, '""')}"`,
      `"${l.followup2Date || ''}"`,
      `"${(l.followup2Comments || '').replace(/"/g, '""')}"`,
      `"${l.leadStatus || ''}"`
    ]);
    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales_leads_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Dynamic lists for filters
  const companiesList = useMemo(() => {
    const set = new Set();
    leads.forEach(l => { if (l.company && l.company !== '—') set.add(l.company.trim()); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [leads]);

  const designationsList = useMemo(() => {
    const set = new Set();
    leads.forEach(l => { if (l.designation && l.designation !== '—') set.add(l.designation.trim()); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [leads]);

  const ownersList = useMemo(() => {
    const set = new Set();
    Object.values(profilesMap).forEach(o => { if (o) set.add(o.trim()); });
    leads.forEach(l => { if (l.owner) set.add(l.owner.trim()); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [leads, profilesMap]);

  const brandsList = useMemo(() => {
    const set = new Set(['Tecnoprism', 'AutomationCOE']);
    leads.forEach(l => { if (l.brand) set.add(l.brand.trim()); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [leads]);

  const sourcesList = useMemo(() => {
    const set = new Set(SOURCES_OPTIONS);
    leads.forEach(l => { if (l.leadSource) set.add(l.leadSource.trim()); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [leads]);

  const addDaysStr = (dateStr, days) => {
    if (!dateStr) return '';
    const clean = String(dateStr).slice(0, 10);
    const [y, m, d] = clean.split('-').map(Number);
    if (!y || !m || !d) return '';
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    const ry = dt.getFullYear();
    const rm = String(dt.getMonth() + 1).padStart(2, '0');
    const rd = String(dt.getDate()).padStart(2, '0');
    return `${ry}-${rm}-${rd}`;
  };

  const isPendingFollowupLead = (l) => {
    const normStatus = (l.leadStatus || 'New').trim();
    if (['Opportunity', 'Postponed', 'Junk Lead'].includes(normStatus)) return false;

    const hasFollowup2Taken = !!(l.followup2Comments && String(l.followup2Comments).trim());
    if (hasFollowup2Taken) return false;

    const t = new Date().toLocaleDateString('en-CA');
    const firstConnect = l.dateOfConnect || l.connectDate || l.connect_date;
    const oneWeekAfterConnect = firstConnect ? addDaysStr(firstConnect, 7) : null;

    const isOneWeekAfterFollow1 = !!oneWeekAfterConnect && oneWeekAfterConnect <= t;
    const isFollowup2DateDue = !!l.followup2Date && String(l.followup2Date).slice(0, 10) <= t;

    return isOneWeekAfterFollow1 || isFollowup2DateDue;
  };

  // Filtered Leads (with filter on all attributes including company name)
  const filteredLeads = useMemo(() => {
    return leads.filter(l => {
      const q = search.trim().toLowerCase();
      const matchSearch = !q ||
        (l.firstName && l.firstName.toLowerCase().includes(q)) ||
        (l.lastName && l.lastName.toLowerCase().includes(q)) ||
        (l.designation && l.designation.toLowerCase().includes(q)) ||
        (l.mobilePhone && l.mobilePhone.toLowerCase().includes(q)) ||
        (l.corporatePhone && l.corporatePhone.toLowerCase().includes(q)) ||
        (l.contactNo && l.contactNo.toLowerCase().includes(q)) ||
        (l.email && l.email.toLowerCase().includes(q)) ||
        (l.company && l.company.toLowerCase().includes(q)) ||
        (l.brand && l.brand.toLowerCase().includes(q)) ||
        (l.owner && l.owner.toLowerCase().includes(q)) ||
        (l.leadSource && l.leadSource.toLowerCase().includes(q)) ||
        (l.leadStage && l.leadStage.toLowerCase().includes(q)) ||
        (l.leadStatus && l.leadStatus.toLowerCase().includes(q)) ||
        (l.comments && l.comments.toLowerCase().includes(q)) ||
        (l.followup2Comments && l.followup2Comments.toLowerCase().includes(q));

      const matchCompany = companyFilter === 'all' || (l.company && l.company.toLowerCase() === companyFilter.toLowerCase());
      const matchDesignation = designationFilter === 'all' || (l.designation && l.designation.toLowerCase() === designationFilter.toLowerCase());
      const matchOwner = ownerFilter === 'all' || l.owner === ownerFilter;
      const matchBrand = brandFilter === 'all' || l.brand === brandFilter;
      const matchSource = sourceFilter === 'all' || l.leadSource === sourceFilter;
      const matchStatus = statusFilter === 'all' || l.leadStatus === statusFilter;
      const effectiveStage = stageFilter !== 'all' ? stageFilter : selectedStage;
      const matchStage = effectiveStage === 'all' || l.leadStage === effectiveStage;
      const matchOverdue = !overdueFilter || isPendingFollowupLead(l);

      return matchSearch && matchCompany && matchDesignation && matchOwner && matchBrand && matchSource && matchStatus && matchStage && matchOverdue;
    });
  }, [leads, search, companyFilter, designationFilter, ownerFilter, brandFilter, sourceFilter, statusFilter, stageFilter, selectedStage, overdueFilter]);

  const hasActiveFilters = Boolean(
    search.trim() ||
    companyFilter !== 'all' ||
    designationFilter !== 'all' ||
    ownerFilter !== 'all' ||
    brandFilter !== 'all' ||
    sourceFilter !== 'all' ||
    statusFilter !== 'all' ||
    stageFilter !== 'all' ||
    selectedStage !== 'all' ||
    overdueFilter
  );

  const activeFilterCount = [
    search.trim() ? 1 : 0,
    companyFilter !== 'all' ? 1 : 0,
    designationFilter !== 'all' ? 1 : 0,
    ownerFilter !== 'all' ? 1 : 0,
    brandFilter !== 'all' ? 1 : 0,
    sourceFilter !== 'all' ? 1 : 0,
    statusFilter !== 'all' ? 1 : 0,
    stageFilter !== 'all' || selectedStage !== 'all' ? 1 : 0,
    overdueFilter ? 1 : 0
  ].reduce((a, b) => a + b, 0);

  const handleResetFilters = () => {
    setSearch('');
    setCompanyFilter('all');
    setDesignationFilter('all');
    setOwnerFilter('all');
    setBrandFilter('all');
    setSourceFilter('all');
    setStatusFilter('all');
    setStageFilter('all');
    setSelectedStage('all');
    setOverdueFilter(false);
  };

  // Stage Distribution Counts (Exact match with screenshot)
  const stages = [
    { id: 'Discovery', label: 'Discovery', count: leads.filter(l => l.leadStage === 'Discovery').length, bg: 'bg-[#5B6B7C]' },
    { id: 'Qualified', label: 'Qualified', count: leads.filter(l => l.leadStage === 'Qualified').length, bg: 'bg-[#00A3E0]' },
    { id: 'Opportunity', label: 'Opportunity', count: leads.filter(l => l.leadStage === 'Opportunity').length, bg: 'bg-[#3B82F6]' },
    { id: 'Pilot/POC', label: 'Pilot/POC', count: leads.filter(l => l.leadStage === 'Pilot/POC').length, bg: 'bg-[#6366F1]' },
    { id: 'Proposal', label: 'Proposal', count: leads.filter(l => l.leadStage === 'Proposal').length, bg: 'bg-[#F59E0B]' },
    { id: 'Value Negotiation', label: 'Value Negoti...', count: leads.filter(l => l.leadStage === 'Value Negotiation').length, bg: 'bg-[#EC4899]' },
    { id: 'Closed Lost', label: 'Closed Lost', count: leads.filter(l => l.leadStage === 'Closed Lost').length, bg: 'bg-[#8B99A8]' },
    { id: 'Closed Won', label: 'Closed Won', count: leads.filter(l => l.leadStage === 'Closed Won').length, bg: 'bg-[#10B981]' },
    { id: 'Client', label: 'Client', count: leads.filter(l => l.leadStage === 'Client').length, bg: 'bg-[#059669]' }
  ];

  const inProgressCount = leads.filter(l => ['Qualified', 'Opportunity', 'Pilot/POC', 'Proposal', 'Value Negotiation'].includes(l.leadStage)).length;
  const closedWonCount = leads.filter(l => ['Closed Won', 'Client'].includes(l.leadStage)).length;
  const pendingCount = leads.filter(isPendingFollowupLead).length;

  return (
    <div className="w-full space-y-6 pb-12">
      {/* Top Notice Header with Live Auto-Sync Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-blue-50/80 to-indigo-50/60 border border-blue-100 rounded-2xl p-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
            ⚡
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">Sales Pipeline & Team Management</h3>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                syncStatus === 'synced' ? 'bg-emerald-100 text-emerald-800' :
                syncStatus === 'syncing' ? 'bg-blue-100 text-blue-800' :
                'bg-rose-100 text-rose-800'
              }`}>
                <span className="relative flex h-2 w-2">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    syncStatus === 'synced' ? 'bg-emerald-400' :
                    syncStatus === 'syncing' ? 'bg-blue-400' :
                    'bg-rose-400'
                  }`}></span>
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${
                    syncStatus === 'synced' ? 'bg-emerald-500' :
                    syncStatus === 'syncing' ? 'bg-blue-500' :
                    'bg-rose-500'
                  }`}></span>
                </span>
                {syncStatus === 'syncing' ? 'Syncing...' : syncStatus === 'synced' ? `Live Auto-Sync (${leads.length} Leads)` : 'Offline / Error'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Connected to <code className="text-blue-700 bg-blue-100/60 px-1 py-0.5 rounded font-mono">prajapatiyash213-glitch/sales</code> (Vercel &amp; Supabase DB)
              {lastSyncTime && <span className="ml-2 text-slate-400">• Last synced at {lastSyncTime}</span>}
              {syncError && <span className="ml-2 text-rose-600 font-semibold">• Error: {syncError}</span>}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => syncData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white text-slate-700 border border-slate-200 rounded-xl text-xs font-bold hover:bg-slate-50 shadow-2xs transition-all cursor-pointer"
          >
            🔄 Sync Now
          </button>
          <a
            href="https://sales-hazel-ten.vercel.app/admin"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold shadow-xs hover:bg-blue-700 transition-all"
          >
            Open Central CRM ↗
          </a>
        </div>
      </div>

      <div className="space-y-6">
        {/* 4 Summary KPI Header Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Card 1: Pipeline Status */}
          <div className="relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-md">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wider uppercase opacity-90">
              <span>Pipeline Status</span>
              <span className="bg-white/20 px-2 py-0.5 rounded-full text-[9px]">Total Pipeline</span>
            </div>
            <div className="mt-3 text-3xl font-extrabold">{leads.length}</div>
            <div className="mt-1 text-xs font-medium opacity-95">{leads.length} Active Leads</div>
          </div>

          {/* Card 2: In Progress */}
          <div className="relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-md">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wider uppercase opacity-90">
              <span>In Progress</span>
              <span className="bg-white/20 px-2 py-0.5 rounded-full text-[9px]">Active Stages</span>
            </div>
            <div className="mt-3 text-3xl font-extrabold">{inProgressCount}</div>
            <div className="mt-1 text-xs font-medium opacity-95">Meeting & Proposals</div>
          </div>

          {/* Card 3: Closed Won */}
          <div className="relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-sky-500 to-cyan-500 text-white shadow-md">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wider uppercase opacity-90">
              <span>Closed Won</span>
              <span className="bg-white/20 px-2 py-0.5 rounded-full text-[9px]">Conversion</span>
            </div>
            <div className="mt-3 text-3xl font-extrabold">{closedWonCount}</div>
            <div className="mt-1 text-xs font-medium opacity-95">₹0.00 Win Ratio</div>
          </div>

          {/* Card 4: Follow-ups Pending */}
          <div className="relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-wider uppercase opacity-90">
              <span>Follow-ups Pending</span>
              <span className="bg-white/20 px-2 py-0.5 rounded-full text-[9px]">Action Needed</span>
            </div>
            <div className="mt-3 text-3xl font-extrabold">{pendingCount}</div>
            <div className="mt-1 text-xs font-medium opacity-95">{pendingCount} Pending Action Items</div>
          </div>
        </div>

        {/* Whole Team Pipeline Header + Stage Breakdown Bar (Exact Image Match) */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              Whole team pipeline <span className="text-slate-400 font-normal">({leads.length})</span>
            </h3>
            <span className="text-xs text-slate-400 font-medium">Tap a stage to filter the list</span>
          </div>

          {/* Multi-segment Stage Progress Bar */}
          <div className="h-16 w-full rounded-2xl overflow-hidden flex bg-slate-100 gap-0.5 p-0.5 border border-slate-100 shadow-2xs">
            {stages.map((st, i) => {
              const isSelected = selectedStage === st.id;
              const flexWeight = st.count > 0 ? st.count * 1.8 : 0.9;
              return (
                <div
                  key={i}
                  onClick={() => setSelectedStage(isSelected ? 'all' : st.id)}
                  style={{ flex: flexWeight }}
                  className={`${st.bg} flex flex-col justify-between p-2.5 text-white transition-all cursor-pointer hover:brightness-105 ${
                    selectedStage !== 'all' && !isSelected ? 'opacity-40 grayscale-30' : 'opacity-100'
                  } ${i === 0 ? 'rounded-l-xl' : ''} ${i === stages.length - 1 ? 'rounded-r-xl' : ''}`}
                  title={`${st.id}: ${st.count} leads (Click to filter)`}
                >
                  <div className="font-extrabold text-base leading-none tracking-tight">
                    {st.count}
                  </div>
                  <div className="font-semibold text-[11px] leading-tight opacity-95 truncate">
                    {st.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Filters & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name, email, company, designation, phone..."
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs w-72 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />

            {/* Company Filter (Explicitly requested by user) */}
            <select
              value={companyFilter}
              onChange={e => setCompanyFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none cursor-pointer"
            >
              <option value="all">All companies ({companiesList.length})</option>
              {companiesList.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {/* Designation Filter */}
            <select
              value={designationFilter}
              onChange={e => setDesignationFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none cursor-pointer"
            >
              <option value="all">All designations ({designationsList.length})</option>
              {designationsList.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            {/* Owner Filter */}
            <select
              value={ownerFilter}
              onChange={e => setOwnerFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none cursor-pointer"
            >
              <option value="all">All members</option>
              {ownersList.map(o => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>

            {/* Brand Filter */}
            <select
              value={brandFilter}
              onChange={e => setBrandFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none cursor-pointer"
            >
              <option value="all">All brands</option>
              {brandsList.map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>

            {/* Source Filter */}
            <select
              value={sourceFilter}
              onChange={e => setSourceFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none cursor-pointer"
            >
              <option value="all">All sources</option>
              {sourcesList.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            {/* Stage Filter */}
            <select
              value={stageFilter}
              onChange={e => {
                setStageFilter(e.target.value);
                setSelectedStage(e.target.value);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none cursor-pointer"
            >
              <option value="all">All stages</option>
              {STAGES_OPTIONS.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none cursor-pointer"
            >
              <option value="all">All statuses</option>
              {STATUSES_OPTIONS.map(st => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>

            {/* Reset Filters Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                title="Reset all filters"
              >
                ✕ Reset ({activeFilterCount})
              </button>
            )}
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setOverdueFilter(!overdueFilter)}
              className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer ${
                overdueFilter
                  ? 'border-rose-500 bg-rose-500 text-white shadow-xs'
                  : 'border-slate-200 text-slate-700 bg-white hover:bg-slate-50'
              }`}
            >
              Pending follow-ups ({pendingCount})
            </button>
            {isAdmin && (
              <button
                onClick={handleExportCsv}
                className="px-3.5 py-1.5 rounded-full border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-all cursor-pointer"
              >
                Export CSV
              </button>
            )}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImportFile}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-1.5 rounded-full border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-all cursor-pointer"
            >
              📥 Import Excel / CSV
            </button>
            <button
              onClick={() => setShowClearModal(true)}
              className="px-3.5 py-1.5 rounded-full border border-red-200 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 transition-all cursor-pointer flex items-center gap-1.5"
              title="Admin action: Clear all leads data"
            >
              🗑️ Clear All Leads
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              + Add lead
            </button>
          </div>
        </div>

        {/* Admin Multi-Select Bulk Actions Bar */}
        {isAdmin && selectedLeadIds.size > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 mb-4 flex items-center justify-between gap-4 flex-wrap shadow-xs">
            <div className="flex items-center gap-3">
              <span className="text-xl">🗑️</span>
              <div>
                <p className="text-sm font-bold text-red-900">
                  {selectedLeadIds.size} {selectedLeadIds.size === 1 ? 'lead' : 'leads'} selected
                </p>
                <p className="text-xs text-red-700">Admin bulk deletion: Selected leads will be permanently deleted.</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedLeadIds(new Set())}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Deselect All
              </button>
              <button
                type="button"
                onClick={handleBulkDelete}
                className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-bold text-white shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                🗑️ Delete {selectedLeadIds.size} Selected {selectedLeadIds.size === 1 ? 'Lead' : 'Leads'}
              </button>
            </div>
          </div>
        )}

        {/* Lead Table (16 columns with Name, Designation, Contact No) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  {isAdmin && (
                    <th className="py-3 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={filteredLeads.length > 0 && selectedLeadIds.size === filteredLeads.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedLeadIds(new Set(filteredLeads.map(l => l.id)));
                          } else {
                            setSelectedLeadIds(new Set());
                          }
                        }}
                        className="rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                        title="Select/Deselect All Visible Leads"
                      />
                    </th>
                  )}
                  <th className="py-3 px-4">FIRST NAME</th>
                  <th className="py-3 px-4">LAST NAME</th>
                  <th className="py-3 px-4">DESIGNATION</th>
                  <th className="py-3 px-4">MOBILE PHONE</th>
                  <th className="py-3 px-4">CORPORATE PHONE</th>
                  <th className="py-3 px-4">EMAIL</th>
                  <th className="py-3 px-4">COMPANY</th>
                  <th className="py-3 px-4">BRAND</th>
                  <th className="py-3 px-4">OWNERSHIP</th>
                  <th className="py-3 px-4">LEAD DATE</th>
                  <th className="py-3 px-4">LEAD SOURCE</th>
                  <th className="py-3 px-4">LEAD STAGE</th>
                  <th className="py-3 px-4">DATE OF CONNECT</th>
                  <th className="py-3 px-4">COMMENTS</th>
                  <th className="py-3 px-4">FOLLOW-UP 2 DATE</th>
                  <th className="py-3 px-4">COMMENTS</th>
                  <th className="py-3 px-4">LEAD STATUS</th>
                  {isAdmin && <th className="py-3 px-4 text-center">ACTION</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredLeads.map(l => (
                  <tr key={l.id} className="hover:bg-slate-50/80 transition-colors">
                    {isAdmin && (
                      <td className="py-3.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedLeadIds.has(l.id)}
                          onChange={(e) => {
                            e.stopPropagation();
                            setSelectedLeadIds(prev => {
                              const next = new Set(prev);
                              if (next.has(l.id)) next.delete(l.id);
                              else next.add(l.id);
                              return next;
                            });
                          }}
                          className="rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                        />
                      </td>
                    )}
                    {/* FIRST NAME */}
                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      <input
                        type="text"
                        value={l.firstName || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLeads(prev => prev.map(item => item.id === l.id ? { ...item, firstName: val } : item));
                        }}
                        onBlur={(e) => {
                          handleUpdateField(l.id, { firstName: e.target.value });
                        }}
                        className="w-24 bg-transparent hover:bg-slate-100/60 focus:bg-white px-1.5 py-0.5 rounded border border-transparent focus:border-slate-300 font-semibold text-xs text-slate-800 focus:outline-none transition-all placeholder:text-slate-400"
                        placeholder="First name"
                      />
                    </td>

                    {/* LAST NAME */}
                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      <input
                        type="text"
                        value={l.lastName || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLeads(prev => prev.map(item => item.id === l.id ? { ...item, lastName: val } : item));
                        }}
                        onBlur={(e) => {
                          handleUpdateField(l.id, { lastName: e.target.value });
                        }}
                        className="w-24 bg-transparent hover:bg-slate-100/60 focus:bg-white px-1.5 py-0.5 rounded border border-transparent focus:border-slate-300 font-semibold text-xs text-slate-800 focus:outline-none transition-all placeholder:text-slate-400"
                        placeholder="Last name"
                      />
                    </td>

                    {/* DESIGNATION */}
                    <td className="py-3.5 px-4 text-slate-600 font-medium">
                      <input
                        type="text"
                        value={l.designation || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLeads(prev => prev.map(item => item.id === l.id ? { ...item, designation: val } : item));
                        }}
                        onBlur={(e) => {
                          handleUpdateField(l.id, { designation: e.target.value });
                        }}
                        className="w-36 bg-transparent hover:bg-slate-100/60 focus:bg-white px-1.5 py-0.5 rounded border border-transparent focus:border-slate-300 text-xs text-slate-600 focus:outline-none transition-all placeholder:text-slate-400"
                        placeholder="Designation"
                        title={l.designation || ''}
                      />
                    </td>

                    {/* MOBILE PHONE */}
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-700">
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={l.mobilePhone || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLeads(prev => prev.map(item => item.id === l.id ? { ...item, mobilePhone: val } : item));
                          }}
                          onBlur={(e) => {
                            handleUpdateField(l.id, { mobilePhone: e.target.value });
                          }}
                          className="w-28 bg-transparent hover:bg-slate-100/60 focus:bg-white px-1.5 py-0.5 rounded border border-transparent focus:border-slate-300 font-mono text-[11px] text-slate-700 focus:outline-none transition-all placeholder:text-slate-400"
                          placeholder="Mobile phone"
                        />
                        {l.mobilePhone && (
                          <a
                            href={`tel:${l.mobilePhone.replace(/\s+/g, '')}`}
                            className="text-slate-400 hover:text-emerald-600 p-0.5 text-xs"
                            title="Call Mobile"
                          >
                            📞
                          </a>
                        )}
                      </div>
                    </td>

                    {/* CORPORATE PHONE */}
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-700">
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={l.corporatePhone || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLeads(prev => prev.map(item => item.id === l.id ? { ...item, corporatePhone: val } : item));
                          }}
                          onBlur={(e) => {
                            handleUpdateField(l.id, { corporatePhone: e.target.value });
                          }}
                          className="w-28 bg-transparent hover:bg-slate-100/60 focus:bg-white px-1.5 py-0.5 rounded border border-transparent focus:border-slate-300 font-mono text-[11px] text-slate-700 focus:outline-none transition-all placeholder:text-slate-400"
                          placeholder="Corporate phone"
                        />
                        {l.corporatePhone && (
                          <a
                            href={`tel:${l.corporatePhone.replace(/\s+/g, '')}`}
                            className="text-slate-400 hover:text-teal-600 p-0.5 text-xs"
                            title="Call Corporate"
                          >
                            📞
                          </a>
                        )}
                      </div>
                    </td>

                    {/* EMAIL */}
                    <td className="py-3.5 px-4 text-slate-600 font-normal">
                      {l.email}
                    </td>

                    {/* COMPANY */}
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <input
                        type="text"
                        value={l.company || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLeads(prev => prev.map(item => item.id === l.id ? { ...item, company: val } : item));
                        }}
                        onBlur={(e) => {
                          handleUpdateField(l.id, { company: e.target.value }, { company: e.target.value });
                        }}
                        className="w-full bg-transparent hover:bg-slate-100/60 focus:bg-white px-1.5 py-0.5 rounded border border-transparent focus:border-slate-300 font-bold text-xs text-slate-900 focus:outline-none transition-all placeholder:text-slate-400"
                        placeholder="Company"
                      />
                    </td>

                    {/* BRAND */}
                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      <select
                        value={l.brand}
                        onChange={(e) => {
                          const newBrand = e.target.value;
                          handleUpdateField(l.id, { brand: newBrand }, { brand: newBrand });
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-800 cursor-pointer focus:outline-none"
                      >
                        <option value="Tecnoprism">Tecnoprism</option>
                        <option value="AutomationCOE">AutomationCOE</option>
                      </select>
                    </td>

                    {/* OWNERSHIP (Interactive pill dropdown) */}
                    <td className="py-3.5 px-4">
                      <select
                        value={l.owner}
                        onChange={(e) => {
                          const newOwner = e.target.value;
                          const profileId = Object.keys(profilesMap).find(id => profilesMap[id] === newOwner) || l.owner_id || "e1914945-b140-46b6-b13d-82b45f053f24";
                          handleUpdateField(l.id, { owner: newOwner, owner_id: profileId }, { owner_id: profileId });
                        }}
                        className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 font-medium shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-orange-500"
                      >
                        <option value="Yash Prajapati">Yash Prajapati</option>
                        <option value="Pinali Timba">Pinali Timba</option>
                        <option value="shashank Jha">shashank Jha</option>
                      </select>
                    </td>

                    {/* LEAD DATE */}
                    <td className="py-3.5 px-4 text-slate-600 text-[11px] font-medium leading-tight">
                      {formatDisplayDate(l.leadDate)}
                    </td>

                    {/* LEAD SOURCE (Interactive Dropdown) */}
                    <td className="py-3.5 px-4 font-medium text-slate-700">
                      <select
                        value={l.leadSource}
                        onChange={(e) => {
                          const newSource = e.target.value;
                          handleUpdateField(l.id, { leadSource: newSource }, { lead_source: newSource });
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 font-medium cursor-pointer focus:outline-none"
                      >
                        {SOURCES_OPTIONS.map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>

                    {/* LEAD STAGE (Interactive Dropdown with Indicator) */}
                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      <div className="flex items-center gap-1.5">
                        <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${
                          l.leadStage === 'Qualified' ? 'bg-emerald-500' :
                          l.leadStage === 'Opportunity' ? 'bg-indigo-500' :
                          l.leadStage === 'Closed Won' ? 'bg-teal-600' :
                          l.leadStage === 'Closed Lost' ? 'bg-rose-500' :
                          'bg-sky-500'
                        }`} />
                        <select
                          value={l.leadStage}
                          onChange={(e) => {
                            const newStage = e.target.value;
                            handleUpdateField(l.id, { leadStage: newStage }, { lead_stage: newStage });
                          }}
                          className="rounded-xl border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 cursor-pointer focus:outline-none"
                        >
                          {STAGES_OPTIONS.map(st => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                    </td>

                    {/* DATE OF CONNECT */}
                    <td className="py-3.5 px-4 text-slate-500 text-xs">
                      <input
                        type={l.dateOfConnect ? "date" : "text"}
                        placeholder="—"
                        value={l.dateOfConnect || ''}
                        onFocus={(e) => { e.target.type = "date"; }}
                        onBlur={(e) => { if (!e.target.value) e.target.type = "text"; }}
                        onChange={(e) => {
                          const val = e.target.value;
                          handleUpdateField(l.id, { dateOfConnect: val }, { connect_date: val });
                        }}
                        className="w-24 bg-transparent hover:bg-slate-100/60 focus:bg-white px-1.5 py-0.5 rounded border border-transparent focus:border-slate-300 text-xs text-slate-600 focus:outline-none transition-all placeholder:text-slate-400"
                      />
                    </td>

                    {/* COMMENTS (First Connect) */}
                    <td className="py-3.5 px-4 text-slate-600 whitespace-normal max-w-xs leading-snug">
                      <input
                        type="text"
                        value={l.comments || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLeads(prev => prev.map(item => item.id === l.id ? { ...item, comments: val } : item));
                        }}
                        onBlur={(e) => {
                          handleUpdateField(l.id, { comments: e.target.value }, { comments: e.target.value });
                        }}
                        placeholder="—"
                        className="w-full bg-transparent hover:bg-slate-100/60 focus:bg-white px-2 py-1 rounded-lg border border-transparent focus:border-slate-300 text-xs text-slate-700 focus:outline-none transition-all placeholder:text-slate-400"
                      />
                    </td>

                    {/* FOLLOW-UP 2 DATE */}
                    <td className="py-3.5 px-4 text-slate-500 text-xs">
                      <input
                        type={l.followup2Date ? "date" : "text"}
                        placeholder="—"
                        value={l.followup2Date || ''}
                        onFocus={(e) => { e.target.type = "date"; }}
                        onBlur={(e) => { if (!e.target.value) e.target.type = "text"; }}
                        onChange={(e) => {
                          const val = e.target.value;
                          handleUpdateField(l.id, { followup2Date: val }, { followup2_date: val });
                        }}
                        className="w-24 bg-transparent hover:bg-slate-100/60 focus:bg-white px-1.5 py-0.5 rounded border border-transparent focus:border-slate-300 text-xs text-slate-600 focus:outline-none transition-all placeholder:text-slate-400"
                      />
                    </td>

                    {/* COMMENTS (Follow-Up 2) */}
                    <td className="py-3.5 px-4 text-slate-600 whitespace-normal max-w-xs leading-snug">
                      <input
                        type="text"
                        value={l.followup2Comments || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLeads(prev => prev.map(item => item.id === l.id ? { ...item, followup2Comments: val } : item));
                        }}
                        onBlur={(e) => {
                          handleUpdateField(l.id, { followup2Comments: e.target.value }, { followup2_comments: e.target.value });
                        }}
                        placeholder="—"
                        className="w-full bg-transparent hover:bg-slate-100/60 focus:bg-white px-2 py-1 rounded-lg border border-transparent focus:border-slate-300 text-xs text-slate-700 focus:outline-none transition-all placeholder:text-slate-400"
                      />
                    </td>

                    {/* LEAD STATUS (Interactive Pill Select) */}
                    <td className="py-3.5 px-4">
                      <select
                        value={l.leadStatus}
                        onChange={(e) => {
                          const newStatus = e.target.value;
                          handleUpdateField(l.id, { leadStatus: newStatus }, { lead_status: newStatus });
                        }}
                        className={`rounded-full border border-transparent px-3 py-1 text-xs font-bold cursor-pointer focus:outline-none ${
                          l.leadStatus === 'New' ? 'bg-sky-100 text-sky-700' :
                          l.leadStatus === 'Attempted to Contact' ? 'bg-amber-100 text-amber-800' :
                          l.leadStatus === 'Contacted' ? 'bg-indigo-100 text-indigo-700' :
                          l.leadStatus === 'In Progress' ? 'bg-blue-100 text-blue-700' :
                          'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {STATUSES_OPTIONS.map(st => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>

                    {/* ADMIN ACTION: DELETE SINGLE LEAD */}
                    {isAdmin && (
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          title={`Delete lead: ${l.email}`}
                          onClick={async () => {
                            const name = [l.firstName, l.lastName].filter(Boolean).join(' ') || l.company || l.email;
                            if (!confirm(`Are you sure you want to delete lead: "${name}" (${l.email})?\n\nThis cannot be undone.`)) {
                              return;
                            }
                            const ok = await deleteLiveLead(l.id);
                            if (ok) {
                              setLeads(prev => prev.filter(item => item.id !== l.id));
                              alert(`Lead "${name}" deleted successfully.`);
                            } else {
                              alert("Failed to delete lead. Please try again.");
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1 transition-colors"
                        >
                          🗑️ Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Lead Right Slide-Over Drawer (Exact Image 4 Match) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Dark Semi-transparent Backdrop */}
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setShowAddModal(false)}
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col h-full">
              {/* Drawer Header */}
              <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
                <h2 className="text-lg font-bold text-slate-900">Add lead</h2>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Scrollable Form Content */}
              <form onSubmit={handleCreateLead} className="flex-1 overflow-y-auto p-6 space-y-6 text-xs text-slate-700">
                {/* Lead details */}
                <div className="space-y-4">
                  <h3 className="font-bold text-slate-900 text-sm">Lead details</h3>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-medium mb-1.5 text-slate-600">First Name</label>
                      <input
                        type="text"
                        value={form.firstName}
                        onChange={e => setForm({ ...form, firstName: e.target.value })}
                        placeholder="e.g. John"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1.5 text-slate-600">Last Name</label>
                      <input
                        type="text"
                        value={form.lastName}
                        onChange={e => setForm({ ...form, lastName: e.target.value })}
                        placeholder="e.g. Doe"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium mb-1.5 text-slate-600">Designation / Role</label>
                    <input
                      type="text"
                      value={form.designation}
                      onChange={e => setForm({ ...form, designation: e.target.value })}
                      placeholder="e.g. VP of Technology"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-medium mb-1.5 text-slate-600">Mobile Phone</label>
                      <input
                        type="tel"
                        value={form.mobilePhone}
                        onChange={e => setForm({ ...form, mobilePhone: e.target.value })}
                        placeholder="e.g. +91 98765 43210"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1.5 text-slate-600">Corporate Phone</label>
                      <input
                        type="tel"
                        value={form.corporatePhone}
                        onChange={e => setForm({ ...form, corporatePhone: e.target.value })}
                        placeholder="e.g. +1 555-019-2834"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium mb-1.5 text-slate-600">Email</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={e => setForm({ ...form, email: e.target.value })}
                      placeholder="name@company.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-medium mb-1.5 text-slate-600">Company Name</label>
                      <input
                        type="text"
                        value={form.company}
                        onChange={e => setForm({ ...form, company: e.target.value })}
                        placeholder="e.g. Acme Corp"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/10 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1.5 text-slate-600">Brand</label>
                      <select
                        value={form.brand}
                        onChange={e => setForm({ ...form, brand: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none bg-white text-xs"
                      >
                        <option value="Tecnoprism">Tecnoprism</option>
                        <option value="AutomationCOE">AutomationCOE</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-medium mb-1.5 text-slate-600">Ownership</label>
                      <select
                        value={form.owner}
                        onChange={e => setForm({ ...form, owner: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none bg-white text-xs"
                      >
                        <option value="Yash Prajapati">Yash Prajapati</option>
                        <option value="Pinali Timba">Pinali Timba</option>
                        <option value="shashank Jha">shashank Jha</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium mb-1.5 text-slate-600">Lead Date</label>
                      <input
                        type="date"
                        value={form.leadDate}
                        onChange={e => setForm({ ...form, leadDate: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-medium mb-1.5 text-slate-600">Lead Source</label>
                      <select
                        value={form.leadSource}
                        onChange={e => setForm({ ...form, leadSource: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none bg-white text-xs"
                      >
                        {SOURCES_OPTIONS.map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium mb-1.5 text-slate-600">Lead Stage</label>
                      <select
                        value={form.leadStage}
                        onChange={e => setForm({ ...form, leadStage: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none bg-white text-xs"
                      >
                        {STAGES_OPTIONS.map(st => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* First connect */}
                <div className="space-y-4 pt-2 border-t border-slate-100">
                  <h3 className="font-bold text-slate-900 text-sm">First connect</h3>
                  <div>
                    <label className="block font-medium mb-1.5 text-slate-600">Date of Connect</label>
                    <input
                      type="date"
                      value={form.dateOfConnect}
                      onChange={e => setForm({ ...form, dateOfConnect: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1.5 text-slate-600">Comments</label>
                    <textarea
                      rows={3}
                      value={form.comments}
                      onChange={e => setForm({ ...form, comments: e.target.value })}
                      placeholder="What was discussed on the first call or meeting"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none text-xs resize-none"
                    />
                  </div>
                </div>

                {/* Follow-up 2 */}
                <div className="space-y-4 pt-2 border-t border-slate-100">
                  <h3 className="font-bold text-slate-900 text-sm">Follow-up 2</h3>
                  <div>
                    <label className="block font-medium mb-1.5 text-slate-600">Follow-up 2 Date</label>
                    <input
                      type="date"
                      value={form.followup2Date}
                      onChange={e => setForm({ ...form, followup2Date: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1.5 text-slate-600">Comments</label>
                    <textarea
                      rows={3}
                      value={form.followup2Comments}
                      onChange={e => setForm({ ...form, followup2Comments: e.target.value })}
                      placeholder="Notes from the second follow-up"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none text-xs resize-none"
                    />
                  </div>
                </div>

                {/* Outcome */}
                <div className="space-y-4 pt-2 border-t border-slate-100 pb-4">
                  <h3 className="font-bold text-slate-900 text-sm">Outcome</h3>
                  <div>
                    <label className="block font-medium mb-1.5 text-slate-600">Lead Status</label>
                    <select
                      value={form.leadStatus}
                      onChange={e => setForm({ ...form, leadStatus: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none bg-white text-xs"
                    >
                      {STATUSES_OPTIONS.map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Drawer Sticky Action Footer */}
                <div className="sticky bottom-0 bg-white border-t border-slate-100 pt-4 pb-2 flex items-center justify-end gap-3 mt-auto">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50 transition-all text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold shadow-md transition-all text-xs cursor-pointer"
                  >
                    Add lead
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Import Options Modal */}
      {showImportModal && (() => {
        const seenEmails = new Set();
        const seenPhones = new Set();
        let newImportCount = 0;
        let dupImportCount = 0;

        pendingImportLeads.forEach(row => {
          const em = row.email.trim().toLowerCase();
          const rowPhones = [row.mobilePhone, row.corporatePhone, row.contactNo]
            .map(v => String(v || '').replace(/\D/g, ''))
            .filter(d => d.length >= 10)
            .map(d => d.slice(-10));
          const dupInSheet = seenEmails.has(em) || rowPhones.some(ph => seenPhones.has(ph));
          const dupInCrm = leads.some(l => {
            if (l.email && l.email.trim().toLowerCase() === em) return true;
            if (rowPhones.length > 0) {
              const leadPhones = [l.mobilePhone, l.corporatePhone, l.contactNo]
                .map(v => String(v || '').replace(/\D/g, ''))
                .filter(d => d.length >= 10)
                .map(d => d.slice(-10));
              if (rowPhones.some(ph => leadPhones.includes(ph))) return true;
            }
            return false;
          });
          if (dupInSheet || dupInCrm) {
            dupImportCount++;
          } else {
            seenEmails.add(em);
            rowPhones.forEach(ph => seenPhones.add(ph));
            newImportCount++;
          }
        });

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Import Leads Options</h3>
                  <p className="text-xs text-slate-500 mt-0.5 truncate max-w-sm" title={importFileName}>
                    File: <strong>{importFileName}</strong> ({pendingImportLeads.length} rows)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !importing && setShowImportModal(false)}
                  className="text-slate-400 hover:text-slate-600 text-sm p-1 rounded-md cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="flex items-center gap-2 mb-4 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                  ✨ {newImportCount} New Leads
                </span>
                {dupImportCount > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 font-bold">
                    ⚠️ {dupImportCount} Duplicates Skipped
                  </span>
                )}
              </div>

              <div className="space-y-3.5 text-xs mb-5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    📌 Select Lead Source
                  </label>
                  <select
                    value={importSource}
                    onChange={e => setImportSource(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-orange-500 text-xs"
                  >
                    <option value="auto">⚡ Auto (Keep from file / Inbound - Referral)</option>
                    {sourcesList.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                    <option value="custom">✏️ Custom Source…</option>
                  </select>
                  {importSource === 'custom' && (
                    <input
                      type="text"
                      value={importCustomSource}
                      onChange={e => setImportCustomSource(e.target.value)}
                      placeholder="Enter custom lead source"
                      className="w-full mt-2 px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-orange-500 text-xs"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      🏷️ Select Brand
                    </label>
                    <select
                      value={importBrand}
                      onChange={e => setImportBrand(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-orange-500 text-xs"
                    >
                      <option value="auto">⚡ Auto (From file)</option>
                      {brandsList.map(b => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      👤 Assign Ownership
                    </label>
                    <select
                      value={importOwner}
                      onChange={e => setImportOwner(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-orange-500 text-xs"
                    >
                      <option value="auto">⚡ Auto (From file)</option>
                      {ownersList.map(o => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={importing || newImportCount === 0 || (importSource === 'custom' && !importCustomSource.trim())}
                  onClick={handleConfirmImport}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 cursor-pointer disabled:opacity-50"
                >
                  {importing ? 'Importing…' : `Import ${newImportCount} New Leads`}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Clear All Leads Confirmation Modal */}
      {showClearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-red-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-11 h-11 rounded-xl bg-red-100 text-red-600 flex items-center justify-center text-xl shrink-0">
                ⚠️
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-red-900">Clear All Leads Data?</h3>
                <p className="text-xs text-slate-500 mt-0.5">Admin confirmation required</p>
              </div>
              <button
                type="button"
                onClick={() => !clearing && setShowClearModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm p-1 rounded-md cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-800 leading-relaxed mb-5">
              This action will <strong>permanently delete all {leads.length} leads</strong> from the live pipeline database. This operation cannot be undone.
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={clearing}
                onClick={() => setShowClearModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearing}
                onClick={async () => {
                  setClearing(true);
                  const ok = await clearAllLiveLeads();
                  if (ok) {
                    await syncData();
                    setShowClearModal(false);
                    alert("All leads have been successfully cleared.");
                  } else {
                    alert("Failed to clear leads. Please try again.");
                  }
                  setClearing(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {clearing ? 'Clearing…' : '🗑️ Yes, Clear All Leads'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
