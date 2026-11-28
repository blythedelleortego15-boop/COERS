export class Model {
 ST = {DRAFT:'DRAFT', PENDING:'PENDING', REVIEW:'UNDER_REVIEW', INCOMPLETE:'INCOMPLETE', APPROVED:'APPROVED', ENROLLED:'ENROLLED', REJECTED:'REJECTED'};
 constructor(db,userId,form={}) { this.state={db,session:{userId},form,step:0}; }
 tx(fn) { return fn(this.state.db); }
 nid(db,k) { db._seq[k]=(db._seq[k]||0)+1;return db._seq[k]; }
 now() {return new Date().toISOString();}
  db() { return this.state.db; }
  activeSy() { return this.db().school_years.find(y => y.is_active) || this.db().school_years[0]; }
  sy(id) { return this.db().school_years.find(y => y.id === id); }
  gl(id) { return this.db().grade_levels.find(g => g.id === id); }
  strand(id) { return this.db().strands.find(s => s.id === id); }
  section(id) { return this.db().sections.find(s => s.id === id); }
  learner(id) { return this.db().learners.find(l => l.id === id); }
  me() { const s = this.state.session; return s ? this.db().users.find(u => u.id === s.userId) : null; }
  myLearner() { const u = this.me(); return u ? this.db().learners.find(l => l.user_id === u.id) : null; }
  myEnrollment() {
    const l = this.myLearner(); if (!l) return null;
    const sy = this.activeSy();
    const list = this.db().enrollments.filter(e => e.learner_id === l.id && e.school_year_id === sy.id);
    return list.length ? list[list.length - 1] : null;
  }
  fullName(l) {
    if (!l || (!(l.last_name || '').trim() && !(l.first_name || '').trim())) return '—';
    return [(l.last_name || '').trim() ? l.last_name.trim() + ',' : '', l.first_name, l.middle_name ? l.middle_name.charAt(0) + '.' : '', l.ext_name || ''].filter(Boolean).join(' ');
  }
  fmt(iso) { if (!iso) return '—'; const d = new Date(iso); return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' + d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }); }
  fmtDay(iso) { if (!iso) return '—'; return new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }); }
  statusTag(st) { return st === this.ST.ENROLLED || st === this.ST.APPROVED ? 'tag-neutral' : st === this.ST.REJECTED || st === this.ST.INCOMPLETE ? 'tag-accent' : 'tag-outline'; }
  audit(db, action, entity, entity_id, details) {
    const u = this.me();
    db.audit_logs.push({ id: this.nid(db, 'al'), user_id: u ? u.id : null, actor: u ? u.email : 'system', action, entity, entity_id: entity_id || null, details: details || '', at: this.now() });
  }
  notify(db, user_id, title, message, enrollment_id) {
    db.notifications.push({ id: this.nid(db, 'nt'), user_id, enrollment_id: enrollment_id || null, title, message, created_at: this.now(), read_at: null });
  }
  requiredDocs(enr, learnerId) {
    const type = (enr && enr.enrollment_type) || 'New';
    const isTransfer = type === 'Transferee' || type === 'Returning (Balik-Aral)';
    return this.db().document_types.filter(d => d.applies === 'all' || (d.applies === 'transferee' && isTransfer)).map(d => {
      const docs = this.db().documents.filter(x => x.learner_id === learnerId && x.document_type_id === d.id);
      let cur = null, carried = null;
      docs.forEach(x => {
        if (enr && x.enrollment_id === enr.id) cur = x;
        else if (d.frequency === 'one_time' && x.verified) carried = x;
      });
      return { type: d, doc: cur, carried, ok: !!(cur && cur.verified) || !!carried, uploaded: !!cur };
    });
  }

  loadForm() {
    const l = this.myLearner(), enr = this.myEnrollment(), db = this.db();
    const f = {};
    if (l) Object.assign(f, { lrn: l.lrn || '', psa_no: l.psa_no, last_name: l.last_name, first_name: l.first_name, middle_name: l.middle_name, ext_name: l.ext_name, birthdate: l.birthdate, sex: l.sex, age: l.age, mother_tongue: l.mother_tongue, religion: l.religion, with_lrn: l.lrn ? 'With LRN' : 'No LRN yet' });
      if (l) {
      const ch = db.learner_characteristics.find(c => c.learner_id === l.id);
      if (ch) Object.assign(f, { is_lwd: !!ch.is_lwd, disability_type: ch.disability_type, is_ip: !!ch.is_ip, ip_community: ch.ip_community, is_4ps: !!ch.is_4ps, household_id: ch.household_id });
      db.addresses.filter(a => a.learner_id === l.id).forEach(a => {
        const p = a.type === 'current' ? 'c_' : 'p_';
        Object.assign(f, { [p + 'house_no']: a.house_no, [p + 'street']: a.street, [p + 'barangay']: a.barangay, [p + 'municipality']: a.municipality, [p + 'province']: a.province, [p + 'zip']: a.zip });
        if (a.type === 'current') f.same_as_permanent = !!a.same_as_permanent;
      });
      db.parent_guardians.filter(g => g.learner_id === l.id).forEach(g => {
        Object.assign(f, { [g.relation + '_name']: g.name, [g.relation + '_contact']: g.contact });
        if (g.relation === 'guardian') f.guardian_relation = g.relationship || '';
      });
    }
    if (enr) {
      const g = this.gl(enr.grade_level_id);
      Object.assign(f, { grade_level: g ? g.name : '', enrollment_type: enr.enrollment_type, contact_number: enr.contact_number || '' });
      const p = db.previous_school_records.find(r => r.enrollment_id === enr.id);
      if (p) Object.assign(f, { last_grade: p.last_grade, last_sy: p.last_sy, last_school: p.last_school, school_id: p.school_id });
      const sp = db.shs_preferences.find(r => r.enrollment_id === enr.id);
      if (sp) Object.assign(f, { semester: sp.semester, track: sp.track_id ? (db.tracks.find(t => t.id === sp.track_id) || {}).name : '', strand: sp.strand_id ? (this.strand(sp.strand_id) || {}).name : '' });
      const lm = db.learning_modalities.find(r => r.enrollment_id === enr.id);
      if (lm) f.modality = lm.modality;
      f.declared = !!enr.declared; f.consent = !!enr.consent; f.privacy = !!enr.privacy; f.signature = enr.signature || '';
    }
    return f;
  }
  isShs() {return !!this.db().grade_levels.find(g=>g.name===this.state.form.grade_level && g.is_shs);}
  needsPrev() {return ['Transferee','Returning (Balik-Aral)','Continuing'].includes(this.state.form.enrollment_type);}
  validateStep(st) {
    const f = this.state.form, e = {};
    const need = (k, msg) => { if (!f[k] || String(f[k]).trim() === '') e[k] = msg || 'This field is required.'; };
    if (st === 0) {
      need('with_lrn'); if (f.with_lrn === 'With LRN') { need('lrn'); if (f.lrn && !/^\d{12}$/.test(String(f.lrn).trim())) e.lrn = 'An LRN must be exactly 12 digits.'; }
      need('last_name'); need('first_name'); need('birthdate'); need('sex'); need('mother_tongue');
      if (f.birthdate && new Date(f.birthdate) > new Date()) e.birthdate = 'Date of birth cannot be in the future.';
      if (f.is_lwd) need('disability_type');
    }
    if (st === 1) {
      need('c_barangay'); need('c_municipality'); need('c_province');
      if (!f.same_as_permanent) { need('p_barangay'); need('p_municipality'); need('p_province'); }
      need('contact_number');
      if (f.contact_number && !/^0\d{10}$/.test(String(f.contact_number).replace(/[\s-]/g, ''))) e.contact_number = 'Enter an 11-digit mobile number starting with 0.';
      if (!f.father_name && !f.mother_name && !f.guardian_name) e.guardian_name = 'Provide at least one parent or guardian.';
    }
    if (st === 2) {
      need('grade_level'); need('enrollment_type');
      if (this.isShs()) { need('semester'); need('track'); need('strand'); }
      if (this.needsPrev()) { need('last_grade'); need('last_sy'); need('last_school'); }
    }
    if (st === 3) {
      if (!f.declared) e.declared = 'You must certify the information.';
      if (!f.consent) e.consent = 'Parent or guardian consent is required.';
      if (!f.privacy) e.privacy = 'Data privacy consent is required.';
      need('signature');
      const enr = this.myEnrollment(), l = this.myLearner();
      const missing = this.requiredDocs(enr, l && l.id).filter(r => !r.ok && !r.uploaded).map(r => r.type.name);
      if (missing.length) e.__docs = 'Missing: ' + missing.join(', ');
    }
    return e;
  }
  commit(status) {
    const f = this.state.form;
    return this.tx(db => {
      db.addresses = db.addresses.filter(a => a.id > 0);
      const u = this.me();
      const l = db.learners.find(x => x.user_id === u.id);
      Object.assign(l, { lrn: f.with_lrn === 'With LRN' ? (f.lrn || '').trim() : null, psa_no: f.psa_no || '', last_name: (f.last_name || '').trim(), first_name: (f.first_name || '').trim(), middle_name: f.middle_name || '', ext_name: f.ext_name || '', birthdate: f.birthdate || '', sex: f.sex || '', age: f.age || '', mother_tongue: f.mother_tongue || '', religion: f.religion || '' });
      const ur = db.users.find(x => x.id === u.id); ur.lrn = l.lrn;
      let ch = db.learner_characteristics.find(c => c.learner_id === l.id);
      if (!ch) { ch = { id: this.nid(db, 'lc'), learner_id: l.id }; db.learner_characteristics.push(ch); }
      Object.assign(ch, { is_lwd: !!f.is_lwd, disability_type: f.disability_type || '', is_ip: !!f.is_ip, ip_community: f.ip_community || '', is_4ps: !!f.is_4ps, household_id: f.household_id || '' });
      const addr = (type, p) => {
        let a = db.addresses.find(x => x.learner_id === l.id && x.type === type);
        if (!a) { a = { id: this.nid(db, 'ad'), learner_id: l.id, type }; db.addresses.push(a); }
        Object.assign(a, { house_no: f[p + 'house_no'] || '', street: f[p + 'street'] || '', barangay: f[p + 'barangay'] || '', municipality: f[p + 'municipality'] || '', province: f[p + 'province'] || '', zip: f[p + 'zip'] || '', country: 'Philippines', same_as_permanent: type === 'current' ? !!f.same_as_permanent : false });
      };
      addr('current', 'c_');
      if (f.same_as_permanent) {
        let a = db.addresses.find(x => x.learner_id === l.id && x.type === 'permanent');
        if (!a) { a = { id: this.nid(db, 'ad'), learner_id: l.id, type: 'permanent' }; db.addresses.push(a); }
        const c = db.addresses.find(x => x.learner_id === l.id && x.type === 'current');
        Object.assign(a, { house_no: c.house_no, street: c.street, barangay: c.barangay, municipality: c.municipality, province: c.province, zip: c.zip, country: 'Philippines' });
      } else addr('permanent', 'p_');
      ['father', 'mother', 'guardian'].forEach(rel => {
        const name = f[rel + '_name'];
        let g = db.parent_guardians.find(x => x.learner_id === l.id && x.relation === rel);
        if (!name) { if (g) db.parent_guardians.splice(db.parent_guardians.indexOf(g), 1); return; }
        if (!g) { g = { id: this.nid(db, 'pg'), learner_id: l.id, relation: rel }; db.parent_guardians.push(g); }
        Object.assign(g, { name, contact: f[rel + '_contact'] || '', relationship: rel === 'guardian' ? (f.guardian_relation || '') : rel });
      });
      const sy = db.school_years.find(y => y.is_active);
      let enr = db.enrollments.filter(x => x.learner_id === l.id && x.school_year_id === sy.id).pop();
      if (!enr) {
        enr = { id: this.nid(db, 'en'), tracking_no: null, learner_id: l.id, school_year_id: sy.id, grade_level_id: null, enrollment_type: 'New', with_lrn: 0, status: this.ST.DRAFT, current_step: 0, contact_number: '', submitted_at: null, decided_at: null, section_id: null, declared: 0, consent: 0, privacy: 0, signature: '', created_at: this.now(), updated_at: this.now() };
        db.enrollments.push(enr);
      }
      const g = db.grade_levels.find(x => x.name === f.grade_level);
      Object.assign(enr, { grade_level_id: g ? g.id : enr.grade_level_id, enrollment_type: f.enrollment_type || 'New', with_lrn: f.with_lrn === 'With LRN' ? 1 : 0, contact_number: f.contact_number || '', current_step: this.state.step, declared: f.declared ? 1 : 0, consent: f.consent ? 1 : 0, privacy: f.privacy ? 1 : 0, signature: f.signature || '', updated_at: this.now() });
      if (status && status !== this.ST.DRAFT) enr.status = status;
      const one = (table, seqKey, payload) => {
        let r = db[table].find(x => x.enrollment_id === enr.id);
        if (!r) { r = { id: this.nid(db, seqKey), enrollment_id: enr.id }; db[table].push(r); }
        Object.assign(r, payload);
      };
      if (this.needsPrev()) one('previous_school_records', 'ps', { last_grade: f.last_grade || '', last_sy: f.last_sy || '', last_school: f.last_school || '', school_id: f.school_id || '' });
      if (this.isShs()) {
        const tr = db.tracks.find(t => t.name === f.track), sd = db.strands.find(s => s.name === f.strand);
        one('shs_preferences', 'sp', { semester: f.semester || '', track_id: tr ? tr.id : null, strand_id: sd ? sd.id : null });
      }
      if (f.modality) one('learning_modalities', 'lm', { modality: f.modality });
      return enr.id;
    });
  }

}
