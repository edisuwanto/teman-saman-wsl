const fs = require('fs');
let content = fs.readFileSync('d:/teman-saman/src/routes/akademik.routes.js', 'utf8');

const createFormHtmlStart = content.indexOf("const formHtml = `", content.indexOf("router.get('/akademik/rapor/create'"));
const createFormHtmlEnd = content.indexOf("</script>`;", createFormHtmlStart) + 11;

const newCreateFormHtml = `const formHtml = \`
  <style>
    .section{margin-bottom:16px}
    input[type=number]{width:70px}
    .add-row{cursor:pointer;color:var(--brand);font-weight:600;border:none;background:none;font-size:.95rem}
    .del-row{cursor:pointer;color:var(--danger);border:none;background:none;font-size:1.1rem;padding:0 4px}
    .err-input{ border-color:var(--danger) !important; background:#fff2f2 !important; box-shadow:0 0 0 3px rgba(201,64,64,.15) !important; }
    table th, table td { padding: 8px; text-align: left; }
    table { width: 100%; border-collapse: collapse; }
    table th { background: var(--bg); font-weight: 600; border-bottom: 1px solid var(--line); }
    table td { border-bottom: 1px solid var(--line); }
  </style>
  <div style="max-width:900px;margin:0 auto">
    <div class="card section"><h3>Identitas Santri</h3>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">
        <div><label>Santri</label><select id="santriSel" onchange="fillIdentity()">\${'<option value="">- Pilih Santri -</option>' + opts}</select></div>
        <div><label>No Induk</label><input id="fNoInduk" name="no_induk" placeholder="Isi manual"/></div>
        <div><label>Kelas</label><select id="fKelas" name="kelas">\${kelasOpts}</select></div>
        <div><label>Semester</label><select id="fSemester" name="semester"><option value="ganjil">Ganjil</option><option value="genap">Genap</option></select></div>
        <div><label>Tahun Ajaran</label><input id="fTahunAjaran" name="tahun_ajaran" value="\${new Date().getMonth() > 5 ? new Date().getFullYear() + '/' + (new Date().getFullYear() + 1) : (new Date().getFullYear() - 1) + '/' + new Date().getFullYear()}" placeholder="2024/2025" required/></div>
      </div>
    </div>
    <div class="card section"><h3>Nilai Mata Pelajaran</h3>
      <div style="overflow:auto"><table id="tblMapel"><thead><tr><th>Nama Mata Pelajaran</th><th>Nilai Angka</th><th>Nilai Huruf</th><th></th></tr></thead>
      <tbody id="mapelBody"></tbody></table></div>
      <button type="button" class="add-row" onclick="addMapelRow()" style="margin-top:10px">+ Tambah Mata Pelajaran</button>
    </div>
    <div class="card section"><h3>Nilai Hafalan</h3>
      <div style="overflow:auto"><table id="tblHafalan"><thead><tr><th>Juz</th><th>Murotal</th><th>Kelancaran</th><th>Tajwid</th><th>Adab</th><th></th></tr></thead>
      <tbody id="hafalanBody"></tbody></table></div>
      <button type="button" class="add-row" onclick="addHafalanRow()" style="margin-top:10px">+ Tambah Juz</button>
    </div>
    <div class="card section" style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn secondary" onclick="submitRapor('draft')">💾 Simpan Draft</button>
      <button class="btn" style="background:#16a34a;border-color:#15803d;color:#fff" onclick="submitRapor('tersimpan')">✅ Simpan & Lanjut ke Pratinjau</button>
      <a class="btn secondary" href="/akademik/rapor">Batal</a>
    </div>
    <div id="formMsg"></div>
  </div>
  <script>
  function v(id){return document.getElementById(id).value}
  function fillIdentity(){
    const val=document.getElementById('santriSel').value;
    if(!val) return;
    const p=val.split('|');
    const sel=document.getElementById('fKelas');
    for(let i=0;i<sel.options.length;i++){if(sel.options[i].value===p[2]){sel.selectedIndex=i;break;}}
  }
  let mapelIdx=0,hafalanIdx=0;
  function addMapelRow(nm,na,nh){
    const i=mapelIdx++;
    const tr=document.createElement('tr');tr.id='mr'+i;
    tr.innerHTML='<td><input data-f="mn" placeholder="Nama Mata Pelajaran" value="'+(nm||'')+'"/></td>'
      +'<td><input type="number" data-f="ma" min="0" max="100" value="'+(na??'')+'" oninput="autoHuruf(this)"/></td>'
      +'<td><input data-f="mh" style="width:60px" value="'+(nh||'')+'"/></td>'
      +'<td><button class="del-row" onclick="this.closest(\\'tr\\').remove()">✕</button></td>';
    document.getElementById('mapelBody').appendChild(tr);
  }
  function addHafalanRow(juz,mu,ke,ta,ad){
    const i=hafalanIdx++;
    const tr=document.createElement('tr');tr.id='hr'+i;
    tr.innerHTML='<td><input data-f="hj" style="width:100px" placeholder="Misal: 30" value="'+(juz||'')+'"/></td>'
      +'<td><input type="number" data-f="hmu" min="0" max="100" placeholder="0-100" value="'+(mu??'')+'"/></td>'
      +'<td><input type="number" data-f="hke" min="0" max="100" placeholder="0-100" value="'+(ke??'')+'"/></td>'
      +'<td><input type="number" data-f="hta" min="0" max="100" placeholder="0-100" value="'+(ta??'')+'"/></td>'
      +'<td><input type="number" data-f="had" min="0" max="100" placeholder="0-100" value="'+(ad??'')+'"/></td>'
      +'<td><button class="del-row" onclick="this.closest(\\'tr\\').remove()">✕</button></td>';
    document.getElementById('hafalanBody').appendChild(tr);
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
      if(n)rows.push({nama:n,angka:isNaN(a)?null:a,huruf:h});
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
  function clearErr(){ document.querySelectorAll('.err-input').forEach(e=>e.classList.remove('err-input')); }
  function markErr(el){ if(el)el.classList.add('err-input'); }
  function validateForm(){
    clearErr(); let ok=true;
    const reqIds=['fKelas','fSemester','fTahunAjaran','santriSel','fNoInduk'];
    reqIds.forEach(id=>{ const el=document.getElementById(id); if(!el||!el.value.trim()){markErr(el);ok=false;} });
    
    let mCount=0, hCount=0;
    document.querySelectorAll('#mapelBody tr').forEach(tr=>{
      const ni=tr.querySelector('[data-f=mn]'), ai=tr.querySelector('[data-f=ma]'), hi=tr.querySelector('[data-f=mh]');
      const n=ni.value.trim(), a=ai.value.trim(), h=hi.value.trim();
      if(n||a||h){
         mCount++;
         if(!n){markErr(ni);ok=false;}
         if(!a||isNaN(a)||a<0||a>100){markErr(ai);ok=false;}
         if(!h||!/^[A-E]$/i.test(h)){markErr(hi);ok=false;}
      }
    });

    document.querySelectorAll('#hafalanBody tr').forEach(tr=>{
      const ji=tr.querySelector('[data-f=hj]'), mui=tr.querySelector('[data-f=hmu]'), kei=tr.querySelector('[data-f=hke]'), tai=tr.querySelector('[data-f=hta]'), adi=tr.querySelector('[data-f=had]');
      const j=ji.value.trim(), mu=mui.value.trim(), ke=kei.value.trim(), ta=tai.value.trim(), ad=adi.value.trim();
      if(j||mu||ke||ta||ad){
         hCount++;
         if(!j){markErr(ji);ok=false;}
         if(!mu||isNaN(mu)||mu<0||mu>100){markErr(mui);ok=false;}
         if(!ke||isNaN(ke)||ke<0||ke>100){markErr(kei);ok=false;}
         if(!ta||isNaN(ta)||ta<0||ta>100){markErr(tai);ok=false;}
         if(!ad||isNaN(ad)||ad<0||ad>100){markErr(adi);ok=false;}
      }
    });

    if(!mCount && !hCount){ alert('Isi minimal satu nilai mata pelajaran atau hafalan!'); ok=false; }
    if(!ok){ document.getElementById('formMsg').innerHTML='<div class="card" style="background:#fef2f2;border-color:var(--danger);color:#991b1b;margin-top:10px">❌ Terdapat isian yang masih kosong atau tidak valid (ditandai warna merah). Silakan lengkapi terlebih dahulu.</div>'; }
    return ok;
  }
  function submitRapor(status){
    if(!validateForm()) return;
    const sel=document.getElementById('santriSel').value;
    const p=sel.split('|');
    const ta=v('fTahunAjaran');
    const mapel=getMapelData();const hafalan=getHafalanData();
    const body={id_santri:p[0],nama_santri:p[1],no_induk_santri:v('fNoInduk'),kelas:v('fKelas'),semester:v('fSemester'),tahun_ajaran:ta,status_rapor:status,mapel:mapel,hafalan:hafalan};
    document.querySelectorAll('.btn').forEach(b=>{b.disabled=true;b.style.opacity='0.5';b.style.pointerEvents='none';});
    fetch('/akademik/rapor/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(r=>r.json()).then(d=>{
      if(d.ok){
         window.location.href = '/akademik/rapor/' + d.raporId;
      }else{
        alert('Error: '+(d.error||'Gagal menyimpan'));
        document.querySelectorAll('.btn').forEach(b=>{b.disabled=false;b.style.opacity='';b.style.pointerEvents='';});
      }
    }).catch(()=>{
      alert('Terjadi kesalahan jaringan.');
      document.querySelectorAll('.btn').forEach(b=>{b.disabled=false;b.style.opacity='';b.style.pointerEvents='';});
    });
  }
  // Init with 1 empty row each
  addMapelRow();addHafalanRow();
  </script>\`;`;

content = content.substring(0, createFormHtmlStart) + newCreateFormHtml + content.substring(createFormHtmlEnd);

// replace view /akademik/rapor/:id
const viewHtmlStart = content.indexOf("const html = `\n    <div class=\"card\"", content.indexOf("router.get('/akademik/rapor/:id'"));
const viewHtmlEnd = content.indexOf("    </div>`;", viewHtmlStart) + 12;

const isSentStr = "\\${isSent ? 'Detail Rapor Santri' : '📋 Pratinjau Rapor Santri'}";
const newViewHtml = `const isSent = rapor.status_rapor === 'terkirim';
  const html = \`
    <div class="card" style="max-width:800px;margin:0 auto">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:8px">
        <h3>\${rapor.status_rapor === 'terkirim' ? 'Detail Rapor Santri' : '📋 Pratinjau Rapor Santri'}</h3>
        <div>\${statusBadge(rapor.status_rapor)}
          \${isAdmin ? \` <a class="btn secondary" style="padding:4px 10px;font-size:.85rem" href="/akademik/rapor/\${rapor.id_rapor}/edit">✏️ Edit</a>\` : ''}
        </div>
      </div>
      <div style="text-align:center;margin-bottom:16px;padding:20px;border:1px solid var(--line);border-radius:12px;background:var(--bg)">
        <strong style="font-size:1.4rem;display:block;margin-bottom:6px">\${escapeHtml(rapor.nama_santri)}</strong>
        <span class="muted" style="font-size:1.05rem">No Induk: \${escapeHtml(rapor.no_induk_santri || '-')}</span><br>
        <span class="muted" style="font-size:1.05rem">Kelas: \${escapeHtml(rapor.kelas || '-')} &bull; Semester: \${rapor.semester ? rapor.semester.charAt(0).toUpperCase() + rapor.semester.slice(1) : '-'}</span><br>
        <span class="muted" style="font-size:1.05rem">Tahun Ajaran: \${escapeHtml(rapor.tahun_ajaran || '-')}</span>
      </div>
      \${mapel.length ? \`<h4>Nilai Mata Pelajaran</h4>
      <div style="overflow:auto"><table style="width:100%;border-collapse:collapse;margin:8px 0;text-align:left;"><thead><tr><th style="border-bottom:1px solid var(--line);padding:8px">No</th><th style="border-bottom:1px solid var(--line);padding:8px">Mata Pelajaran</th><th style="border-bottom:1px solid var(--line);padding:8px">Nilai Angka</th><th style="border-bottom:1px solid var(--line);padding:8px">Nilai Huruf</th></tr></thead><tbody>
      \${mapel.map((m, i) => \`<tr><td style="border-bottom:1px solid var(--line);padding:8px">\${i + 1}</td><td style="border-bottom:1px solid var(--line);padding:8px">\${escapeHtml(m.nama_mata_pelajaran)}</td><td style="border-bottom:1px solid var(--line);padding:8px">\${m.nilai_angka ?? '-'}</td><td style="border-bottom:1px solid var(--line);padding:8px">\${escapeHtml(m.nilai_huruf || '-')}</td></tr>\`).join('')}
      </tbody></table></div>
      <div style="text-align:right;font-weight:700;padding:8px 0">Rata-rata Mapel: \${rapor.rata_rata_mapel != null ? Number(rapor.rata_rata_mapel).toFixed(2) : '-'}</div>\` : ''}
      \${hafalan.length ? \`<h4>Nilai Hafalan</h4>
      <div style="overflow:auto"><table style="width:100%;border-collapse:collapse;margin:8px 0;text-align:left;"><thead><tr><th style="border-bottom:1px solid var(--line);padding:8px">Juz</th><th style="border-bottom:1px solid var(--line);padding:8px">Murotal</th><th style="border-bottom:1px solid var(--line);padding:8px">Kelancaran</th><th style="border-bottom:1px solid var(--line);padding:8px">Tajwid</th><th style="border-bottom:1px solid var(--line);padding:8px">Adab</th><th style="border-bottom:1px solid var(--line);padding:8px">Rata-rata</th></tr></thead><tbody>
      \${hafalan.map(h => \`<tr><td style="border-bottom:1px solid var(--line);padding:8px">\${escapeHtml(h.juz)}</td><td style="border-bottom:1px solid var(--line);padding:8px">\${h.murotal ?? '-'}</td><td style="border-bottom:1px solid var(--line);padding:8px">\${h.kelancaran ?? '-'}</td><td style="border-bottom:1px solid var(--line);padding:8px">\${h.tajwid ?? '-'}</td><td style="border-bottom:1px solid var(--line);padding:8px">\${h.adab ?? '-'}</td><td style="border-bottom:1px solid var(--line);padding:8px">\${h.rata_rata != null ? Number(h.rata_rata).toFixed(2) : '-'}</td></tr>\`).join('')}
      </tbody></table></div>
      <div style="text-align:right;font-weight:700;padding:8px 0">Rata-rata Hafalan: \${rapor.rata_rata_hafalan != null ? Number(rapor.rata_rata_hafalan).toFixed(2) : '-'}</div>\` : ''}
      
      <div style="margin-top:20px;padding-top:20px;border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;">
        <a class="btn secondary" href="/akademik/rapor">← Kembali ke Daftar</a>
        \${isAdmin && rapor.status_rapor !== 'terkirim' ? \`
        <form method="POST" action="/akademik/rapor/\${rapor.id_rapor}/send" style="display:inline" onsubmit="return confirm('Kirim rapor ini ke santri? Rapor tidak dapat diubah lagi setelah dikirim.')">
          <button class="btn" style="background:#16a34a;border-color:#15803d;font-size:1.05rem;padding:8px 24px">📤 Kirim Rapor ke Santri</button>
        </form>
        \` : ''}
      </div>
    </div>\`;`;

content = content.substring(0, viewHtmlStart) + newViewHtml + content.substring(viewHtmlEnd);

// replace edit route formHtml
const editFormHtmlStart = content.indexOf("const formHtml = `", content.indexOf("router.get('/akademik/rapor/:id/edit'"));
const editFormHtmlEnd = content.indexOf("</script>`;", editFormHtmlStart) + 11;

const newEditFormHtml = `const formHtml = \`
  <style>
    .section{margin-bottom:16px}
    input[type=number]{width:70px}
    .add-row{cursor:pointer;color:var(--brand);font-weight:600;border:none;background:none;font-size:.95rem}
    .del-row{cursor:pointer;color:var(--danger);border:none;background:none;font-size:1.1rem;padding:0 4px}
    .err-input{ border-color:var(--danger) !important; background:#fff2f2 !important; box-shadow:0 0 0 3px rgba(201,64,64,.15) !important; }
    table th, table td { padding: 8px; text-align: left; }
    table { width: 100%; border-collapse: collapse; }
    table th { background: var(--bg); font-weight: 600; border-bottom: 1px solid var(--line); }
    table td { border-bottom: 1px solid var(--line); }
  </style>
  <div style="max-width:900px;margin:0 auto">
    <div class="card section"><h3>Edit Rapor — \${escapeHtml(rapor.nama_santri)}</h3>
      <input type="hidden" id="raporId" value="\${rapor.id_rapor}"/>
      <div class="grid" style="grid-template-columns:1fr 1fr;gap:10px">
        <div><label>Nama Santri</label><input id="fNama" value="\${escapeHtml(rapor.nama_santri)}" readonly style="background:var(--bg);cursor:not-allowed"/></div>
        <div><label>No Induk</label><input id="fNoInduk" value="\${escapeHtml(rapor.no_induk_santri || '')}"/></div>
        <div><label>Kelas</label><select id="fKelas">\${kelasOpts}</select></div>
        <div><label>Semester</label><select id="fSemester"><option value="ganjil" \${rapor.semester === 'ganjil' ? 'selected' : ''}>Ganjil</option><option value="genap" \${rapor.semester === 'genap' ? 'selected' : ''}>Genap</option></select></div>
        <div><label>Tahun Ajaran</label><input id="fTahunAjaran" value="\${escapeHtml(rapor.tahun_ajaran)}" required/></div>
      </div>
    </div>
    <div class="card section"><h3>Nilai Mata Pelajaran</h3>
      <div style="overflow:auto"><table id="tblMapel"><thead><tr><th>Nama Mata Pelajaran</th><th>Nilai Angka</th><th>Nilai Huruf</th><th></th></tr></thead>
      <tbody id="mapelBody"></tbody></table></div>
      <button type="button" class="add-row" onclick="addMapelRow()" style="margin-top:10px">+ Tambah Mata Pelajaran</button>
    </div>
    <div class="card section"><h3>Nilai Hafalan</h3>
      <div style="overflow:auto"><table id="tblHafalan"><thead><tr><th>Juz</th><th>Murotal</th><th>Kelancaran</th><th>Tajwid</th><th>Adab</th><th></th></tr></thead>
      <tbody id="hafalanBody"></tbody></table></div>
      <button type="button" class="add-row" onclick="addHafalanRow()" style="margin-top:10px">+ Tambah Juz</button>
    </div>
    <div class="card section" style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn secondary" onclick="submitEdit('draft')">💾 Simpan Draft</button>
      <button class="btn" style="background:#16a34a;border-color:#15803d;color:#fff" onclick="submitEdit('tersimpan')">✅ Simpan & Lanjut ke Pratinjau</button>
      <a class="btn secondary" href="/akademik/rapor">Batal</a>
    </div>
    <div id="formMsg"></div>
  </div>
  <script>
  function v(id){return document.getElementById(id).value}
  let mapelIdx=0,hafalanIdx=0;
  function addMapelRow(nm,na,nh){
    const i=mapelIdx++;
    const tr=document.createElement('tr');tr.id='mr'+i;
    tr.innerHTML='<td><input data-f="mn" placeholder="Nama Mata Pelajaran" value="'+(nm||'')+'"/></td>'
      +'<td><input type="number" data-f="ma" min="0" max="100" value="'+(na??'')+'" oninput="autoHuruf(this)"/></td>'
      +'<td><input data-f="mh" style="width:60px" value="'+(nh||'')+'"/></td>'
      +'<td><button class="del-row" onclick="this.closest(\\'tr\\').remove()">✕</button></td>';
    document.getElementById('mapelBody').appendChild(tr);
  }
  function addHafalanRow(juz,mu,ke,ta,ad){
    const i=hafalanIdx++;
    const tr=document.createElement('tr');tr.id='hr'+i;
    tr.innerHTML='<td><input data-f="hj" style="width:100px" placeholder="Misal: 30" value="'+(juz||'')+'"/></td>'
      +'<td><input type="number" data-f="hmu" min="0" max="100" placeholder="0-100" value="'+(mu??'')+'"/></td>'
      +'<td><input type="number" data-f="hke" min="0" max="100" placeholder="0-100" value="'+(ke??'')+'"/></td>'
      +'<td><input type="number" data-f="hta" min="0" max="100" placeholder="0-100" value="'+(ta??'')+'"/></td>'
      +'<td><input type="number" data-f="had" min="0" max="100" placeholder="0-100" value="'+(ad??'')+'"/></td>'
      +'<td><button class="del-row" onclick="this.closest(\\'tr\\').remove()">✕</button></td>';
    document.getElementById('hafalanBody').appendChild(tr);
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
      if(n)rows.push({nama:n,angka:isNaN(a)?null:a,huruf:h});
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
  function clearErr(){ document.querySelectorAll('.err-input').forEach(e=>e.classList.remove('err-input')); }
  function markErr(el){ if(el)el.classList.add('err-input'); }
  function validateForm(){
    clearErr(); let ok=true;
    const reqIds=['fKelas','fSemester','fTahunAjaran'];
    reqIds.forEach(id=>{ const el=document.getElementById(id); if(!el||!el.value.trim()){markErr(el);ok=false;} });
    
    let mCount=0, hCount=0;
    document.querySelectorAll('#mapelBody tr').forEach(tr=>{
      const ni=tr.querySelector('[data-f=mn]'), ai=tr.querySelector('[data-f=ma]'), hi=tr.querySelector('[data-f=mh]');
      const n=ni.value.trim(), a=ai.value.trim(), h=hi.value.trim();
      if(n||a||h){
         mCount++;
         if(!n){markErr(ni);ok=false;}
         if(!a||isNaN(a)||a<0||a>100){markErr(ai);ok=false;}
         if(!h||!/^[A-E]$/i.test(h)){markErr(hi);ok=false;}
      }
    });

    document.querySelectorAll('#hafalanBody tr').forEach(tr=>{
      const ji=tr.querySelector('[data-f=hj]'), mui=tr.querySelector('[data-f=hmu]'), kei=tr.querySelector('[data-f=hke]'), tai=tr.querySelector('[data-f=hta]'), adi=tr.querySelector('[data-f=had]');
      const j=ji.value.trim(), mu=mui.value.trim(), ke=kei.value.trim(), ta=tai.value.trim(), ad=adi.value.trim();
      if(j||mu||ke||ta||ad){
         hCount++;
         if(!j){markErr(ji);ok=false;}
         if(!mu||isNaN(mu)||mu<0||mu>100){markErr(mui);ok=false;}
         if(!ke||isNaN(ke)||ke<0||ke>100){markErr(kei);ok=false;}
         if(!ta||isNaN(ta)||ta<0||ta>100){markErr(tai);ok=false;}
         if(!ad||isNaN(ad)||ad<0||ad>100){markErr(adi);ok=false;}
      }
    });

    if(!mCount && !hCount){ alert('Isi minimal satu nilai mata pelajaran atau hafalan!'); ok=false; }
    if(!ok){ document.getElementById('formMsg').innerHTML='<div class="card" style="background:#fef2f2;border-color:var(--danger);color:#991b1b;margin-top:10px">❌ Terdapat isian yang masih kosong atau tidak valid (ditandai warna merah). Silakan lengkapi terlebih dahulu.</div>'; }
    return ok;
  }
  function submitEdit(status){
    if(!validateForm()) return;
    const mapel=getMapelData();const hafalan=getHafalanData();
    const ta=v('fTahunAjaran');
    const raporId=v('raporId');
    const body={kelas:v('fKelas'),semester:v('fSemester'),tahun_ajaran:ta,status_rapor:status,mapel:mapel,hafalan:hafalan};
    document.querySelectorAll('.btn').forEach(b=>{b.disabled=true;b.style.opacity='0.5';b.style.pointerEvents='none';});
    fetch('/akademik/rapor/'+raporId+'/update',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(r=>r.json()).then(d=>{
      if(d.ok){
         window.location.href = '/akademik/rapor/' + raporId;
      }else{
        alert('Error: '+(d.error||'Gagal'));
        document.querySelectorAll('.btn').forEach(b=>{b.disabled=false;b.style.opacity='';b.style.pointerEvents='';});
      }
    }).catch(()=>{
      alert('Terjadi kesalahan jaringan.');
      document.querySelectorAll('.btn').forEach(b=>{b.disabled=false;b.style.opacity='';b.style.pointerEvents='';});
    });
  }
  // Load existing data
  const _m=\${mapelJson};const _h=\${hafalanJson};
  _m.forEach(m=>addMapelRow(m.nama,m.angka,m.huruf));
  _h.forEach(h=>addHafalanRow(h.juz,h.murotal,h.kelancaran,h.tajwid,h.adab));
  if(!_m.length)addMapelRow();if(!_h.length)addHafalanRow();
  </script>\`;`;

content = content.substring(0, editFormHtmlStart) + newEditFormHtml + content.substring(editFormHtmlEnd);

fs.writeFileSync('d:/teman-saman/src/routes/akademik.routes.js', content, 'utf8');
console.log('Done replacement');
