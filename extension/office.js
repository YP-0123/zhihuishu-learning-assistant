'use strict';
// Small, dependency-free OOXML writer. Cell content is always text, never formulas.
globalThis.Office=(()=>{
 const enc=new TextEncoder(),xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const esc=t=>String(t??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 function zip(files){
  const parts=[],central=[];let pos=0,size=0,count=0;
  const h=(...values)=>new Uint8Array(values.flatMap(([a,n])=>Array.from({length:n},(_,i)=>a>>>(i*8)&255)));
  for(const [path,v] of Object.entries(files)){
   const name=enc.encode(path),data=typeof v==='string'?enc.encode(v):v;let crc=-1;
   for(const b of data){crc^=b;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
   const meta=h([20,2],[2048,2],[0,2],[0,2],[33,2],[~crc,4],[data.length,4],[data.length,4],[name.length,2],[0,2]);
   parts.push(h([0x04034b50,4]),meta,name,data);
   central.push(h([0x02014b50,4],[20,2]),meta,h([0,2],[0,2],[0,2],[0,4],[pos,4]),name);
   pos+=30+name.length+data.length;size+=46+name.length;count++;
  }
  return new Blob([...parts,...central,h([0x06054b50,4],[0,2],[0,2],[count,2],[count,2],[size,4],[pos,4],[0,2])]);
 }
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const rels=a=>xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+a.map(([id,type,target])=>'<Relationship Id="'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>';
 function base(main,types){
  return {'_rels/.rels':rels([['rId1','officeDocument',main]]),'[Content_Types].xml':xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>'+Object.entries(types).map(([part,type])=>'<Override PartName="/'+part+'" ContentType="application/vnd.openxmlformats-officedocument.'+type+'+xml"/>').join('')+'</Types>'};
 }
 const choices=q=>q.options.map((o,i)=>String.fromCharCode(65+i)+'. '+o);
 const wrong=q=>Object.values(q.attempts||{}).filter(x=>x.wrong===true).length;
 function sheet(qs){
  const f=base('xl/workbook.xml',{'xl/workbook.xml':'spreadsheetml.sheet.main','xl/worksheets/sheet1.xml':'spreadsheetml.worksheet','xl/styles.xml':'spreadsheetml.styles'});
  const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  f['xl/workbook.xml']=xml+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="知识点复习" sheetId="1" r:id="rId1"/></sheets></workbook>';
  f['xl/_rels/workbook.xml.rels']=rels([['rId1','worksheet','worksheets/sheet1.xml'],['rId2','styles','styles.xml']]);
  f['xl/styles.xml']=xml+'<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Microsoft YaHei"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Microsoft YaHei"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF126560"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const rows=[['序号','课程','知识点','题型','题干','选项','平台答案','最近作答','解析','收录批次','确认错题次数','首次收录','图片'],...qs.map((q,i)=>[i+1,q.name||q.course,q.topics.join('\n'),q.type,q.stem,choices(q).join('\n'),q.answers.join('；')||'待核对',Object.values(q.attempts).at(-1)?.mine.join('；')||'',q.analysis,q.visits.length,wrong(q),q.first.slice(0,10),q.incomplete?'需补图':q.images.length?'见 Word':''])];
  f['xl/worksheets/sheet1.xml']=xml+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols>'+[8,26,30,11,56,52,28,26,46,13,18,16,15].map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'" ht="'+(i?Math.min(400,Math.max(108,Math.ceil(String(r[5]).length/22)*21+50,Math.ceil(String(r[4]).length/26)*21)):27)+'" customHeight="1">'+r.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="'+(typeof v==='number'?'n':'inlineStr')+'" s="'+(i?0:1)+'">'+(typeof v==='number'?'<v>'+v+'</v>':'<is><t xml:space="preserve">'+esc(v)+'</t></is>')+'</c>').join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:M'+rows.length+'"/></worksheet>';
  return zip(f);
 }
 function word(qs,show){
  const f=base('word/document.xml',{'word/document.xml':'wordprocessingml.document.main'}),links=[];
  const p=(s,n=22,c='20334B',bold=false,keep=false)=>'<w:p><w:pPr>'+(keep?'<w:keepNext/>':'')+'<w:spacing w:before="50" w:after="75" w:line="320" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="微软雅黑"/>'+(bold?'<w:b/>':'')+'<w:color w:val="'+c+'"/><w:sz w:val="'+n+'"/></w:rPr><w:t xml:space="preserve">'+esc(s).replace(/\n/g,'</w:t><w:br/><w:t>')+'</w:t></w:r></w:p>';
  let body=p(show?'知识点复习 · 答案与解析':'知识点复习 · 自测卷',34,'095E61',true,true)+p(qs.length+' 道题  /  '+(show?'仅显示已收录的参考答案，缺失项标注待核对':'请在题号旁填写答案'),20,'536F85'),prev='';
  qs.forEach((q,i)=>{
    const group=(q.name||q.course)+'  /  '+q.topics.join('、');
    if(group!==prev){body+=p(group,23,'106D71',true,true);prev=group}
    body+=p((i+1)+'．['+q.type+'] '+q.stem,22,'112C43',true,true);
    choices(q).forEach((o,k)=>body+=p('    '+o,21,'253D50',false,k<q.options.length-1));
    for(const img of q.images){
      if(!img.data){body+=p('图片未收录，请回看原题。',20,'994621');continue}
      const id=links.length+1,path='media/q'+id+'.png',bin=Uint8Array.from(atob(img.data.split(',')[1]),x=>x.charCodeAt(0)),dv=new DataView(bin.buffer),w=dv.getUint32(16),h=dv.getUint32(20),ratio=Math.min(9525,4900000/w,3600000/h),dim='cx="'+Math.round(w*ratio)+'" cy="'+Math.round(h*ratio)+'"';
      f['word/'+path]=bin;links.push(['rId'+id,'image',path]);
      body+=p('附图 · '+img.assoc,19,'506984',false,true)+'<w:p><w:r><w:drawing><wp:inline><wp:extent '+dim+'/><wp:docPr id="'+id+'" name="image'+id+'"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'" name="image"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext '+dim+'/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
    }
    if(show)body+=p('参考答案   '+(q.answers.join('；')||'待核对'),21,'056860',true)+(q.analysis?p('解析   '+q.analysis):'');
  });
  f['word/document.xml']=xml+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="'+rel+'" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1050" w:right="1150" w:bottom="1050" w:left="1150"/></w:sectPr></w:body></w:document>';
  if(links.length)f['word/_rels/document.xml.rels']=rels(links);
  return zip(f);
 }
 return {sheet,word,wrong,choices};
})();
