// Helper functions and HTML generators for Rapor Santri
const { escapeHtml } = require('../ui/ui');

const kelasOptions = ["I'dad", "Mubaligin Awal", "Mubaligin Lanjutan", "Mubaligin Akhir", "Takhosus Awal", "Takhosus Lanjutan", "Takhosus Akhir", "Online"];

function kelasOpts(selected) {
  return kelasOptions.map(k => `<option value="${k}" ${selected === k ? 'selected' : ''}>${k}</option>`).join('');
}

const keputusanLabels = { naik_kelas: 'Naik Kelas', tetap_di_kelas: 'Tetap di Kelas', lulus: 'Lulus', belum_ditentukan: 'Belum Ditentukan' };
const sikapLabels = { A: 'Sangat Baik', B: 'Baik', C: 'Cukup', D: 'Perlu Bimbingan' };

function raporFormStyle() {
  return `<style>
    .section{margin-bottom:16px}
    input[type=number]{width:70px}
    .add-row{cursor:pointer;color:var(--brand);font-weight:600;border:none;background:none;font-size:.95rem}
    .del-row{cursor:pointer;color:var(--danger);border:none;background:none;font-size:1.1rem;padding:0 4px}
    .err-input{border-color:var(--danger)!important;background:#fff2f2!important;box-shadow:0 0 0 3px rgba(201,64,64,.15)!important}
    table th,table td{padding:8px;text-align:left}
    table{width:100%;border-collapse:collapse}
    table th{background:var(--bg);font-weight:600;border-bottom:1px solid var(--line)}
    table td{border-bottom:1px solid var(--line)}
    .sec-title{display:flex;align-items:center;gap:8px;margin-bottom:8px}
    .sec-title h3{margin:0}
    .sec-icon{font-size:1.3rem}
  </style>`;
}

function raporFormScript(mode, raporId) {
  const isEdit = mode === 'edit';
  return `<script>
  function v(id){return document.getElementById(id)?document.getElementById(id).value:''}
  function fillIdentity(){
    const val=document.getElementById('santriSel');
    if(!val)return;const vv=val.value;if(!vv)return;
    const p=vv.split('|');
    const sel=document.getElementById('fKelas');
    for(let i=0;i<sel.options.length;i++){if(sel.options[i].value===p[2]){sel.selectedIndex=i;break;}}
    const ni=document.getElementById('fNoInduk');if(ni)ni.value=p[3]||'';
  }
  let mapelIdx=0,hafalanIdx=0,ekskulIdx=0,prestasiIdx=0;
  function addMapelRow(nm,na,nh,kkm,cp){
    const tr=document.createElement('tr');tr.id='mr'+(mapelIdx++);
    tr.innerHTML='<td><input data-f="mn" placeholder="Nama Mapel" value="'+(nm||'')+'"/></td>'
      +'<td><input type="number" data-f="mkkm" min="0" max="100" style="width:60px" value="'+(kkm??70)+'"/></td>'
      +'<td><input type="number" data-f="ma" min="0" max="100" value="'+(na??'')+'" oninput="autoHuruf(this)"/></td>'
      +'<td><input data-f="mh" style="width:60px" value="'+(nh||'')+'"/></td>'
      +'<td><input data-f="mcp" placeholder="Capaian Kompetensi" value="'+(cp||'')+'"/></td>'
      +'<td><button type="button" class="del-row" onclick="this.closest(\\u0027tr\\u0027).remove()">✕</button></td>';
    document.getElementById('mapelBody').appendChild(tr);
  }
  function addHafalanRow(juz,mu,ke,ta,ad){
    const tr=document.createElement('tr');tr.id='hr'+(hafalanIdx++);
    tr.innerHTML='<td><input data-f="hj" style="width:100px" placeholder="Misal: 30" value="'+(juz||'')+'"/></td>'
      +'<td><input type="number" data-f="hmu" min="0" max="100" placeholder="0-100" value="'+(mu??'')+'"/></td>'
      +'<td><input type="number" data-f="hke" min="0" max="100" placeholder="0-100" value="'+(ke??'')+'"/></td>'
      +'<td><input type="number" data-f="hta" min="0" max="100" placeholder="0-100" value="'+(ta??'')+'"/></td>'
      +'<td><input type="number" data-f="had" min="0" max="100" placeholder="0-100" value="'+(ad??'')+'"/></td>'
      +'<td><button type="button" class="del-row" onclick="this.closest(\\u0027tr\\u0027).remove()">✕</button></td>';
    document.getElementById('hafalanBody').appendChild(tr);
  }
  function addEkskulRow(nm,nl,kt){
    const tr=document.createElement('tr');tr.id='er'+(ekskulIdx++);
    tr.innerHTML='<td><input data-f="en" placeholder="Nama Ekskul" value="'+(nm||'')+'"/></td>'
      +'<td><select data-f="ev"><option value="Sangat Baik" '+(nl==='Sangat Baik'?'selected':'')+'>Sangat Baik</option><option value="Baik" '+(nl==='Baik'?'selected':'')+'>Baik</option><option value="Cukup" '+(nl==='Cukup'?'selected':'')+'>Cukup</option></select></td>'
      +'<td><input data-f="ek" placeholder="Keterangan" value="'+(kt||'')+'"/></td>'
      +'<td><button type="button" class="del-row" onclick="this.closest(\\u0027tr\\u0027).remove()">✕</button></td>';
    document.getElementById('ekskulBody').appendChild(tr);
  }
  function addPrestasiRow(nm,tg,pr){
    const tr=document.createElement('tr');tr.id='pr'+(prestasiIdx++);
    tr.innerHTML='<td><input data-f="pn" placeholder="Nama Prestasi" value="'+(nm||'')+'"/></td>'
      +'<td><select data-f="pt"><option value="Internal" '+(tg==='Internal'?'selected':'')+'>Internal</option><option value="Kecamatan" '+(tg==='Kecamatan'?'selected':'')+'>Kecamatan</option><option value="Kabupaten" '+(tg==='Kabupaten'?'selected':'')+'>Kabupaten</option><option value="Provinsi" '+(tg==='Provinsi'?'selected':'')+'>Provinsi</option><option value="Nasional" '+(tg==='Nasional'?'selected':'')+'>Nasional</option></select></td>'
      +'<td><input data-f="pp" placeholder="Juara/Peringkat" value="'+(pr||'')+'"/></td>'
      +'<td><button type="button" class="del-row" onclick="this.closest(\\u0027tr\\u0027).remove()">✕</button></td>';
    document.getElementById('prestasiBody').appendChild(tr);
  }
  function autoHuruf(el){
    const n=parseInt(el.value);const tr=el.closest('tr');
    const h=tr.querySelector('[data-f=mh]');
    if(isNaN(n)){h.value='';return;}
    h.value=n>=85?'A':n>=75?'B':n>=65?'C':n>=50?'D':'E';
  }
  function getMapelData(){
    const rows=[];document.querySelectorAll('#mapelBody tr').forEach(tr=>{
      const n=tr.querySelector('[data-f=mn]').value.trim();
      const a=parseInt(tr.querySelector('[data-f=ma]').value);
      const h=tr.querySelector('[data-f=mh]').value.trim();
      const k=parseInt(tr.querySelector('[data-f=mkkm]').value);
      const cp=tr.querySelector('[data-f=mcp]')?tr.querySelector('[data-f=mcp]').value.trim():'';
      if(n)rows.push({nama:n,angka:isNaN(a)?null:a,huruf:h,kkm:isNaN(k)?70:k,capaian:cp});
    });return rows;
  }
  function getHafalanData(){
    const rows=[];document.querySelectorAll('#hafalanBody tr').forEach(tr=>{
      const j=tr.querySelector('[data-f=hj]').value.trim();
      const mu=parseInt(tr.querySelector('[data-f=hmu]').value);
      const ke=parseInt(tr.querySelector('[data-f=hke]').value);
      const ta=parseInt(tr.querySelector('[data-f=hta]').value);
      const ad=parseInt(tr.querySelector('[data-f=had]').value);
      if(j)rows.push({juz:j,murotal:isNaN(mu)?null:mu,kelancaran:isNaN(ke)?null:ke,tajwid:isNaN(ta)?null:ta,adab:isNaN(ad)?null:ad});
    });return rows;
  }
  function getEkskulData(){
    const rows=[];document.querySelectorAll('#ekskulBody tr').forEach(tr=>{
      const n=tr.querySelector('[data-f=en]').value.trim();
      const v=tr.querySelector('[data-f=ev]').value;
      const k=tr.querySelector('[data-f=ek]').value.trim();
      if(n)rows.push({nama:n,nilai:v,keterangan:k});
    });return rows;
  }
  function getPrestasiData(){
    const rows=[];document.querySelectorAll('#prestasiBody tr').forEach(tr=>{
      const n=tr.querySelector('[data-f=pn]').value.trim();
      const t=tr.querySelector('[data-f=pt]').value;
      const p=tr.querySelector('[data-f=pp]').value.trim();
      if(n)rows.push({nama:n,tingkat:t,peringkat:p});
    });return rows;
  }
  function clearErr(){document.querySelectorAll('.err-input').forEach(e=>e.classList.remove('err-input'));}
  function markErr(el){if(el)el.classList.add('err-input');}
  function validateForm(status){
    clearErr();let ok=true;
    const reqIds=${isEdit ? "['fKelas','fSemester','fTahunAjaran']" : "['fKelas','fSemester','fTahunAjaran','santriSel']"};
    reqIds.forEach(id=>{const el=document.getElementById(id);if(!el||!el.value.trim()){markErr(el);ok=false;}});
    let mCount=0;
    document.querySelectorAll('#mapelBody tr').forEach(tr=>{
      const ni=tr.querySelector('[data-f=mn]'),ai=tr.querySelector('[data-f=ma]'),hi=tr.querySelector('[data-f=mh]');
      const n=ni.value.trim(),a=ai.value.trim(),h=hi.value.trim();
      if(n||a||h){
         mCount++;
         if(!n){markErr(ni);ok=false;}
         if(status !== 'draft') {
            if(!a||isNaN(a)||a<0||a>100){markErr(ai);ok=false;}
            if(!h||!/^[A-E]$/i.test(h)){markErr(hi);ok=false;}
         }
      }
    });
    let hCount=0;
    document.querySelectorAll('#hafalanBody tr').forEach(tr=>{
      const ji=tr.querySelector('[data-f=hj]'),mui=tr.querySelector('[data-f=hmu]'),kei=tr.querySelector('[data-f=hke]'),tai=tr.querySelector('[data-f=hta]'),adi=tr.querySelector('[data-f=had]');
      const j=ji.value.trim(),mu=mui.value.trim(),ke=kei.value.trim(),ta=tai.value.trim(),ad=adi.value.trim();
      if(j||mu||ke||ta||ad){
         hCount++;if(!j){markErr(ji);ok=false;}
         if(status !== 'draft') {
            if(!mu||isNaN(mu)||mu<0||mu>100){markErr(mui);ok=false;}
            if(!ke||isNaN(ke)||ke<0||ke>100){markErr(kei);ok=false;}
            if(!ta||isNaN(ta)||ta<0||ta>100){markErr(tai);ok=false;}
            if(!ad||isNaN(ad)||ad<0||ad>100){markErr(adi);ok=false;}
         }
      }
    });
    if(status !== 'draft' && !mCount && !hCount){alert('Isi minimal satu nilai mata pelajaran atau hafalan!');ok=false;}
    if(!ok){document.getElementById('formMsg').innerHTML='<div class="card" style="background:#fef2f2;border-color:var(--danger);color:#991b1b;margin-top:10px">❌ Terdapat isian yang masih kosong atau tidak valid.' + (status === 'draft' ? '' : ' Anda bisa memilih Simpan Draft jika nilai belum lengkap.') + '</div>';}
    return ok;
  }
  function submitRapor(status){
    if(!validateForm(status))return;
    const body={
      ${isEdit ? `no_induk_santri:v('fNoInduk'),kelas:v('fKelas'),` : `id_santri:document.getElementById('santriSel').value.split('|')[0],nama_santri:document.getElementById('santriSel').value.split('|')[1],no_induk_santri:v('fNoInduk'),kelas:v('fKelas'),`}
      semester:v('fSemester'),tahun_ajaran:v('fTahunAjaran'),status_rapor:status,
      nama_musyrif:v('fMusyrif'),nama_mudir:v('fMudir'),tanggal_rapor:v('fTanggalRapor'),
      total_hari_efektif:parseInt(v('fHariEfektif'))||0,jumlah_hadir:parseInt(v('fHadir'))||0,
      jumlah_sakit:parseInt(v('fSakit'))||0,jumlah_izin:parseInt(v('fIzin'))||0,jumlah_alfa:parseInt(v('fAlfa'))||0,
      sikap_spiritual:v('fSikapSpiritual'),sikap_sosial:v('fSikapSosial'),catatan_akhlak:v('fCatatanAkhlak'),
      target_hafalan:v('fTargetHafalan'),capaian_hafalan:v('fCapaianHafalan'),
      total_hafalan_keseluruhan:v('fTotalHafalan'),catatan_hafalan:v('fCatatanHafalan'),
      catatan_musyrif:v('fCatatanMusyrif'),catatan_mudir:v('fCatatanMudir'),
      keputusan:v('fKeputusan'),kelas_selanjutnya:v('fKelasSelanjutnya'),
      peringkat:parseInt(v('fPeringkat'))||null,jumlah_siswa_kelas:parseInt(v('fJumlahSiswa'))||null,
      mapel:getMapelData(),hafalan:getHafalanData(),ekskul:getEkskulData(),prestasi:getPrestasiData()
    };
    document.querySelectorAll('.btn').forEach(b=>{b.disabled=true;b.style.opacity='0.5';b.style.pointerEvents='none';});
    const url=${isEdit ? `'/akademik/rapor/'+v('raporId')+'/update'` : `'/akademik/rapor/create'`};
    fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(r=>r.json()).then(d=>{
      if(d.ok){
        if(d.targetUserId) window.location.href='/akademik/rapor/santri/'+d.targetUserId;
        else window.location.href='/akademik/rapor/'+(d.raporId||${isEdit ? `v('raporId')` : `''`});
      }
      else{alert('Data belum tersimpan. Terdapat kendala: '+(d.error||'Gagal menyimpan'));document.querySelectorAll('.btn').forEach(b=>{b.disabled=false;b.style.opacity='';b.style.pointerEvents='';});}
    }).catch(()=>{alert('Terjadi kesalahan jaringan. Data belum tersimpan.');document.querySelectorAll('.btn').forEach(b=>{b.disabled=false;b.style.opacity='';b.style.pointerEvents='';});});
  }
  </script>`;
}

function raporFormSections(data) {
  const r = data || {};
  const kOpts = kelasOpts(r.kelas);
  const defaultTA = r.tahun_ajaran || (new Date().getMonth() > 5 ? new Date().getFullYear() + '/' + (new Date().getFullYear() + 1) : (new Date().getFullYear() - 1) + '/' + new Date().getFullYear());
  const formatYMD = d => { if(!d) return ''; try{ const dt=new Date(d); return isNaN(dt.getTime()) ? '' : dt.toISOString().slice(0,10); }catch(e){return '';} };
  const today = formatYMD(new Date());
  const kelasNextOpts = kelasOpts(r.kelas_selanjutnya);

  return `
    <!-- Section 1: Identitas -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">👤</span><h3>Identitas Santri</h3></div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">
        ${r._santriSelect || ''}
        <div><label>No Induk</label><input id="fNoInduk" value="${escapeHtml(r.no_induk_santri || '')}" placeholder="No induk santri"/></div>
        <div><label>Kelas</label><select id="fKelas">${kOpts}</select></div>
        <div><label>Semester</label><select id="fSemester"><option value="ganjil" ${r.semester === 'ganjil' ? 'selected' : ''}>Ganjil</option><option value="genap" ${r.semester === 'genap' ? 'selected' : ''}>Genap</option></select></div>
        <div><label>Tahun Ajaran</label><input id="fTahunAjaran" value="${escapeHtml(defaultTA)}" placeholder="2024/2025" required/></div>
        <div><label>Musyrif/Musyrifah</label><input id="fMusyrif" value="${escapeHtml(r.nama_musyrif || '')}" placeholder="Wali kelas"/></div>
        <div><label>Mudir Pesantren</label><input id="fMudir" value="${escapeHtml(r.nama_mudir || '')}" placeholder="Nama mudir"/></div>
        <div><label>Tanggal Rapor</label><input type="date" id="fTanggalRapor" value="${r.tanggal_rapor ? formatYMD(r.tanggal_rapor) : today}"/></div>
      </div>
    </div>

    <!-- Section 2: Kehadiran -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">📅</span><h3>Kehadiran</h3></div>
      <div class="grid" style="grid-template-columns:repeat(5,1fr);gap:10px">
        <div><label>Hari Efektif</label><input type="number" id="fHariEfektif" value="${r.total_hari_efektif || 0}" min="0" style="width:100%"/></div>
        <div><label>Hadir</label><input type="number" id="fHadir" value="${r.jumlah_hadir || 0}" min="0" style="width:100%"/></div>
        <div><label>Sakit</label><input type="number" id="fSakit" value="${r.jumlah_sakit || 0}" min="0" style="width:100%"/></div>
        <div><label>Izin</label><input type="number" id="fIzin" value="${r.jumlah_izin || 0}" min="0" style="width:100%"/></div>
        <div><label>Alfa</label><input type="number" id="fAlfa" value="${r.jumlah_alfa || 0}" min="0" style="width:100%"/></div>
      </div>
    </div>

    <!-- Section 3: Sikap/Akhlak -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">🕌</span><h3>Penilaian Sikap / Akhlak</h3></div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">
        <div><label>Sikap Spiritual</label><select id="fSikapSpiritual">
          <option value="">- Pilih -</option>
          ${['A', 'B', 'C', 'D'].map(g => `<option value="${g}" ${r.sikap_spiritual === g ? 'selected' : ''}>${g} — ${sikapLabels[g]}</option>`).join('')}
        </select></div>
        <div><label>Sikap Sosial</label><select id="fSikapSosial">
          <option value="">- Pilih -</option>
          ${['A', 'B', 'C', 'D'].map(g => `<option value="${g}" ${r.sikap_sosial === g ? 'selected' : ''}>${g} — ${sikapLabels[g]}</option>`).join('')}
        </select></div>
        <div style="grid-column:span 2"><label>Catatan Akhlak</label><textarea id="fCatatanAkhlak" rows="2" placeholder="Deskripsi sikap santri...">${escapeHtml(r.catatan_akhlak || '')}</textarea></div>
      </div>
    </div>

    <!-- Section 4: Mata Pelajaran -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">📚</span><h3>Nilai Mata Pelajaran</h3></div>
      <div style="overflow:auto"><table id="tblMapel"><thead><tr><th>Nama Mata Pelajaran</th><th>KKM</th><th>Nilai Angka</th><th>Nilai Huruf</th><th>Capaian Kompetensi</th><th></th></tr></thead>
      <tbody id="mapelBody"></tbody></table></div>
      <button type="button" class="add-row" onclick="addMapelRow()" style="margin-top:10px">+ Tambah Mata Pelajaran</button>
    </div>

    <!-- Section 5: Hafalan -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">📖</span><h3>Nilai Hafalan Al-Quran</h3></div>
      <div class="grid" style="grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:12px">
        <div><label>Target Hafalan</label><input id="fTargetHafalan" value="${escapeHtml(r.target_hafalan || '')}" placeholder="Misal: Juz 1-3"/></div>
        <div><label>Capaian Hafalan</label><input id="fCapaianHafalan" value="${escapeHtml(r.capaian_hafalan || '')}" placeholder="Misal: Juz 1-2"/></div>
        <div><label>Total Hafalan Keseluruhan</label><input id="fTotalHafalan" value="${escapeHtml(r.total_hafalan_keseluruhan || '')}" placeholder="Misal: 5 Juz"/></div>
      </div>
      <div style="overflow:auto"><table id="tblHafalan"><thead><tr><th>Juz</th><th>Murotal</th><th>Kelancaran</th><th>Tajwid</th><th>Adab</th><th></th></tr></thead>
      <tbody id="hafalanBody"></tbody></table></div>
      <button type="button" class="add-row" onclick="addHafalanRow()" style="margin-top:10px">+ Tambah Juz</button>
      <div style="margin-top:10px"><label>Catatan Hafalan</label><textarea id="fCatatanHafalan" rows="2" placeholder="Catatan pembimbing tahfidz...">${escapeHtml(r.catatan_hafalan || '')}</textarea></div>
    </div>

    <!-- Section 6: Ekstrakurikuler -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">🏅</span><h3>Ekstrakurikuler</h3></div>
      <div style="overflow:auto"><table id="tblEkskul"><thead><tr><th>Nama Kegiatan</th><th>Nilai</th><th>Keterangan</th><th></th></tr></thead>
      <tbody id="ekskulBody"></tbody></table></div>
      <button type="button" class="add-row" onclick="addEkskulRow()" style="margin-top:10px">+ Tambah Ekstrakurikuler</button>
    </div>

    <!-- Section 7: Prestasi -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">🏆</span><h3>Prestasi</h3></div>
      <div style="overflow:auto"><table id="tblPrestasi"><thead><tr><th>Nama Prestasi</th><th>Tingkat</th><th>Peringkat</th><th></th></tr></thead>
      <tbody id="prestasiBody"></tbody></table></div>
      <button type="button" class="add-row" onclick="addPrestasiRow()" style="margin-top:10px">+ Tambah Prestasi</button>
    </div>

    <!-- Section 8: Catatan & Keputusan -->
    <div class="card section"><div class="sec-title"><span class="sec-icon">📝</span><h3>Catatan & Keputusan</h3></div>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">
        <div style="grid-column:span 2"><label>Catatan Musyrif</label><textarea id="fCatatanMusyrif" rows="3" placeholder="Komentar menyeluruh dari musyrif...">${escapeHtml(r.catatan_musyrif || '')}</textarea></div>
        <div style="grid-column:span 2"><label>Catatan Mudir</label><textarea id="fCatatanMudir" rows="2" placeholder="Catatan dari mudir pesantren...">${escapeHtml(r.catatan_mudir || '')}</textarea></div>
        <div><label>Keputusan</label><select id="fKeputusan">
          ${Object.entries(keputusanLabels).map(([k, v]) => `<option value="${k}" ${r.keputusan === k ? 'selected' : ''}>${v}</option>`).join('')}
        </select></div>
        <div><label>Kelas Selanjutnya</label><select id="fKelasSelanjutnya"><option value="">- Pilih -</option>${kelasNextOpts}</select></div>
        <div><label>Peringkat</label><input type="number" id="fPeringkat" value="${r.peringkat || ''}" min="1" placeholder="Urutan" style="width:100%"/></div>
        <div><label>Jumlah Siswa di Kelas</label><input type="number" id="fJumlahSiswa" value="${r.jumlah_siswa_kelas || ''}" min="1" placeholder="Total siswa" style="width:100%"/></div>
      </div>
    </div>`;
}

module.exports = { kelasOptions, kelasOpts, keputusanLabels, sikapLabels, raporFormStyle, raporFormScript, raporFormSections };
