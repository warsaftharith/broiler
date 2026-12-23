const $=id=>document.getElementById(id);
const ids=['farm','docDate','harvestDate','age','placed','dead','culled','sold','sackCount','sackWeight','avgWeight','totalWeight'];
const num=id=> {
    const v=parseFloat($(id).value);
    return Number.isFinite(v)?v:0
}
;
const mode=()=>document.querySelector('input[name="weightMode"]:checked').value;
let history=JSON.parse(localStorage.getItem('broiler_periods_v1')||'[]');
let lastResult=null;
function updateAge() {
    if($('docDate').value&&$('harvestDate').value) {
        const d1=new Date($('docDate').value+'T00:00:00'),d2=new Date($('harvestDate').value+'T00:00:00');
        const days=Math.round((d2-d1)/86400000);
        if(days>=0)$('age').value=days;
    }
}
function suggestedSold() {
    return Math.max(0,num('placed')-num('dead')-num('culled'))
}
function syncSold() {
    if(!$('sold').dataset.manual)$('sold').value=suggestedSold();
    $('soldMirror').value=$('sold').value;
}
function readData() {
    const placed=num('placed'),dead=num('dead'),culled=num('culled'),sold=num('sold'),sackCount=num('sackCount'),sackWeight=num('sackWeight'),feed=sackCount*sackWeight,age=num('age');
    let biomass=0,avg=0;
    if(mode()==='average') {
        avg=num('avgWeight');
        biomass=avg*sold
    }
    else {
        biomass=num('totalWeight');
        avg=sold>0?biomass/sold:0
    }
    const depletionCount=dead+culled;
    const depletion=placed>0?depletionCount/placed*100:0;
    const mortality=placed>0?dead/placed*100:0;
    const livability=100-depletion;
    const fcr=biomass>0?feed/biomass:NaN;
    const ip=(Number.isFinite(fcr)&&fcr>0&&age>0)?livability*avg/(age*fcr)*100:NaN;
    const adg=age>0?avg/age*1000:NaN;
    return  {
        farm:$('farm').value.trim(),docDate:$('docDate').value,harvestDate:$('harvestDate').value,placed,dead,culled,sold,sackCount,sackWeight,feed,sacks:sackCount,age,avg,biomass,mortality,depletion,livability,fcr,ip,adg,mode:mode()
    }
    ;
}
function fmt(v,d=2) {
    return Number.isFinite(v)?v.toLocaleString('id-ID', {
        minimumFractionDigits:d,maximumFractionDigits:d
    }
    ):'—'
}
function calculate() {
    updateAge();
    syncSold();
    const r=readData();
    lastResult=r;
    $('ip').textContent=fmt(r.ip);
    $('fcr').textContent=fmt(r.fcr,3);
    $('mortality').textContent=fmt(r.mortality)+'%';
    $('depletion').textContent=fmt(r.depletion)+'%';
    $('live').textContent=fmt(r.livability)+'%';
    $('adg').textContent=fmt(r.adg,1);
    $('biomass').textContent=fmt(r.biomass);
    $('feedBird').textContent=fmt(r.sold>0?r.feed/r.sold:NaN,3);
    $('sacks').textContent=fmt(r.sacks,0);
    const errors=[];
    if(r.placed<=0)errors.push('Populasi awal harus diisi.');
    if(r.dead+r.culled>r.placed)errors.push('Kematian + afkir melebihi populasi awal.');
    if(r.sold<0||r.sold>r.placed-r.dead-r.culled)errors.push('Jumlah panen melebihi populasi yang tersisa.');
    if(r.age<=0)errors.push('Umur harus lebih dari 0 hari.');
    if(r.sackCount<=0)errors.push('Jumlah karung pakan harus lebih dari 0.');
    if(r.sackWeight<=0)errors.push('Berat setiap karung harus lebih dari 0.');
    if(r.biomass<=0)errors.push('Bobot panen harus lebih dari 0.');
    if(r.mode==='average'&&r.avg<=0)errors.push('Bobot rata-rata harus lebih dari 0.');
    if(r.mode==='total'&&r.sold<=0)errors.push('Jumlah panen harus lebih dari 0 untuk menghitung bobot rata-rata.');
    if(r.docDate&&r.harvestDate&&new Date(r.harvestDate)<new Date(r.docDate))errors.push('Tanggal panen tidak boleh sebelum tanggal DOC.');
    $('validation').textContent=errors.join(' ');
    const box=$('assessment');
    box.className='status';
    if(errors.length) {
        box.classList.add('warn');
        box.textContent='Belum dapat dinilai: '+errors.join(' ');
        return
    }
    if(r.ip>=325&&r.fcr<=1.65&&r.depletion<=5) {
        box.classList.add('good');
        box.textContent='Performa sangat baik menurut patokan ilustratif. Bandingkan tetap dengan target strain dan umur.'
    }
    else if(r.ip<250||r.fcr>1.8||r.depletion>8) {
        box.classList.add('bad');
        box.textContent='Perlu evaluasi. Periksa konsumsi pakan, bobot, kesehatan, kualitas DOC, lingkungan, dan pencatatan.'
    }
    else {
        box.classList.add('warn');
        box.textContent='Performa perlu dibandingkan dengan target strain, umur panen, dan standar integrator.'
    }
}
function payload() {
    calculate();
    return readData()
}
function save() {
    const r=payload();
    if(!$('farm').value.trim()) {
        alert('Isi nama kandang/periode terlebih dahulu.');
        return
    }
    if(!Number.isFinite(r.ip)||$('validation').textContent) {
        alert('Periksa data yang belum valid sebelum menyimpan.');
        return
    }
    const record= {
        ...r,id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),savedAt:new Date().toISOString()
    }
    ;
    history.unshift(record);
    localStorage.setItem('broiler_periods_v1',JSON.stringify(history));
    renderHistory();
    alert('Periode berhasil disimpan di browser ini.');
}
function renderHistory() {
    $('history').innerHTML='';
    if(!history.length) {
        $('history').innerHTML='<tr><td colspan="7">Belum ada periode tersimpan.</td></tr>';
        return
    }
    history.forEach(r=> {
        const tr=document.createElement('tr');
        const cells=[r.farm||'Tanpa nama',r.age+' hari',fmt(r.avg)+' kg',fmt(r.fcr,3),fmt(r.ip),fmt(r.depletion)+'%'];
        cells.forEach(v=> {
            const td=document.createElement('td');
            td.textContent=v;
            tr.appendChild(td)
        }
        );
        const td=document.createElement('td');
        td.className='no-print';
        const load=document.createElement('button');
        load.className='secondary';
        load.textContent='Buka';
        load.onclick=()=>loadRecord(r.id);
        const del=document.createElement('button');
        del.className='danger';
        del.textContent='Hapus';
        del.style.marginLeft='5px';
        del.onclick=()=>deleteRecord(r.id);
        td.append(load,del);
        tr.appendChild(td);
        $('history').appendChild(tr);
    }
    );
}
function loadRecord(id) {
    const r=history.find(x=>x.id===id);
    if(!r)return;
    ids.forEach(k=> {
        if($(k))$(k).value=r[k]??''
    }
    );
    $('sold').dataset.manual='1';
    document.querySelector(`input[name="weightMode"][value="${r.mode}"]`).checked=true;
    toggleMode();
    calculate();
    window.scrollTo( {
        top:0,behavior:'smooth'
    }
    );
}
function deleteRecord(id) {
    if(!confirm('Hapus periode ini?'))return;
    history=history.filter(x=>x.id!==id);
    localStorage.setItem('broiler_periods_v1',JSON.stringify(history));
    renderHistory()
}
function toggleMode() {
    const avg=mode()==='average';
    $('averageFields').classList.toggle('hidden',!avg);
    $('totalFields').classList.toggle('hidden',avg);
    calculate()
}
function resetForm() {
    if(!confirm('Kosongkan seluruh input form? Data periode tersimpan tidak ikut dihapus.'))return;
    ids.forEach(k=>$(k).value='');
    $('dead').value=0;
    $('culled').value=0;
    $('sold').dataset.manual='';
    $('sold').value='';
    $('avgWeight').value='';
    $('totalWeight').value='';
    document.querySelector('input[name="weightMode"][value="average"]').checked=true;
    toggleMode();
    syncSold();
    calculate();
}
$('sold').addEventListener('input',()=> {
    $('sold').dataset.manual='1';
    $('soldMirror').value=$('sold').value;
    calculate()
}
);
['placed','dead','culled'].forEach(k=>$(k).addEventListener('input',()=> {
    if(!$('sold').dataset.manual)syncSold();
    calculate()
}
));
ids.filter(k=>k!=='sold'&&k!=='placed'&&k!=='dead'&&k!=='culled').forEach(k=>$(k).addEventListener('input',calculate));
$('docDate').addEventListener('change',calculate);
$('harvestDate').addEventListener('change',calculate);
document.querySelectorAll('input[name="weightMode"]').forEach(x=>x.addEventListener('change',toggleMode));
$('calculate').onclick=calculate;
$('save').onclick=save;
$('reset').onclick=resetForm;
$('export').onclick=()=> {
    const blob=new Blob([JSON.stringify(history,null,2)], {
        type:'application/json'
    }
    );
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='backup-broiler-period.json';
    a.click();
    URL.revokeObjectURL(a.href)
}
;
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=> {
    const f=e.target.files[0];
    if(!f)return;
    try {
        const data=JSON.parse(await f.text());
        if(!Array.isArray(data))throw Error();
        history=data;
        localStorage.setItem('broiler_periods_v1',JSON.stringify(history));
        renderHistory();
        alert('Backup berhasil dipulihkan.')
    }
    catch {
        alert('File backup tidak valid.')
    }
    e.target.value=''
}
;
$('sackWeight').addEventListener('input',calculate);
$('sackCount').addEventListener('input',calculate);
syncSold();
toggleMode();
renderHistory();
calculate();
