import{i as e,o as t,r as n,s as r,t as i}from"./createLucideIcon-BPy3JS1h.js";import{f as a,u as o}from"./index-BMfR7Nk1.js";import{n as s,r as c,t as l}from"./format-DLLRhW2f.js";var u=i(`download`,[[`path`,{d:`M12 15V3`,key:`m9g1x1`}],[`path`,{d:`M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4`,key:`ih7n3h`}],[`path`,{d:`m7 10 5 5 5-5`,key:`brsn70`}]]),d=i(`file-text`,[[`path`,{d:`M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z`,key:`1oefj6`}],[`path`,{d:`M14 2v5a1 1 0 0 0 1 1h5`,key:`wfsgrz`}],[`path`,{d:`M10 9H8`,key:`b1mrlr`}],[`path`,{d:`M16 13H8`,key:`t4e002`}],[`path`,{d:`M16 17H8`,key:`z1uh3a`}]]),f=i(`printer`,[[`path`,{d:`M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2`,key:`143wyd`}],[`path`,{d:`M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6`,key:`1itne7`}],[`rect`,{x:`6`,y:`14`,width:`12`,height:`8`,rx:`1`,key:`1ue0tg`}]]),p=595.28,m=841.89,h=40,g=m-44,_=48,v=2.2,y=e=>e.replaceAll(`₹`,`Rs. `).replaceAll(`–`,`-`).replaceAll(`—`,`-`).replaceAll(`•`,`*`).replaceAll(`›`,`>`).replaceAll(`×`,`x`).replace(/[^\x20-\x7E]/g,` `),b=e=>{let t=e.replaceAll(`₹`,`Rs. `).replaceAll(`–`,`-`).replaceAll(`—`,`-`).replaceAll(`•`,`*`).replaceAll(`›`,`>`).replaceAll(`×`,`x`);return/[^\x20-\x7E]/.test(t)},x=e=>y(e).replaceAll(`\\`,`\\\\`).replaceAll(`(`,`\\(`).replaceAll(`)`,`\\)`),S=(e,t,n=!1)=>e.length*t*(n?.56:.51),C=null;function w(){return typeof document>`u`?null:(C||=document.createElement(`canvas`).getContext(`2d`),C)}function T([e,t,n]){return`rgb(${Math.round(e*255)}, ${Math.round(t*255)}, ${Math.round(n*255)})`}function E(e){let t=e.split(`,`)[1]??``,n=atob(t),r=new Uint8Array(n.length);for(let e=0;e<n.length;e++)r[e]=n.charCodeAt(e);return r}var D=class{pages=[[]];unicodeDetected=!1;y=g;constructor(e={}){e.unicode&&(this.unicodeDetected=!0)}get pageCommands(){return this.pages[this.pages.length-1]}ensureSpace(e){this.y-e<_&&(this.pages.push([]),this.y=g)}text(e,t,n,r={}){b(e)&&(this.unicodeDetected=!0),this.pageCommands.push({kind:`text`,value:e,x:t,y:n,size:r.size??10,bold:r.bold??!1,color:r.color??[.1,.12,.1],align:r.align??`left`})}rect(e,t,n,r,i){this.pageCommands.push({kind:`rect`,x:e,y:t,width:n,height:r,fillRgb:i})}line(e,t,n,r,i=[.82,.87,.82],a=.6){this.pageCommands.push({kind:`line`,x1:e,y1:t,x2:n,y2:r,rgb:i,width:a})}wrapText(e,t,n=9){let r=e.trim();if(!r)return[``];if(b(r)||this.unicodeDetected){let e=w();if(e){e.font=`400 ${n}px "Noto Sans Gujarati", "Noto Sans Variable", "Inter", sans-serif`;let i=t*5.1,a=r.split(/\s+/).filter(Boolean),o=[],s=``;for(let t of a){let n=s?`${s} ${t}`:t;!s||e.measureText(n).width<=i?s=n:(o.push(s),s=t)}return s&&o.push(s),o.length>0?o:[``]}}let i=y(r).trim().split(/\s+/).filter(Boolean);if(i.length===0)return[``];let a=[],o=``;for(let e of i)o?o.length+1+e.length<=t?o=`${o} ${e}`:(a.push(o),o=e):o=e;return o&&a.push(o),a}renderPageToJpegBytes(e){let t=Math.round(p*v),n=Math.round(m*v),r=document.createElement(`canvas`);r.width=t,r.height=n;let i=r.getContext(`2d`);if(!i)return{bytes:new Uint8Array,width:t,height:n};i.fillStyle=`#ffffff`,i.fillRect(0,0,t,n),i.textBaseline=`alphabetic`;for(let t of e)if(t.kind===`rect`){i.fillStyle=T(t.fillRgb);let e=m-(t.y+t.height);i.fillRect(t.x*v,e*v,t.width*v,t.height*v)}else t.kind===`line`?(i.strokeStyle=T(t.rgb),i.lineWidth=t.width*v,i.beginPath(),i.moveTo(t.x1*v,(m-t.y1)*v),i.lineTo(t.x2*v,(m-t.y2)*v),i.stroke()):(i.fillStyle=T(t.color),i.font=`${t.bold?`700`:`400`} ${t.size*v}px "Noto Sans Gujarati", "Noto Sans Variable", "Inter", sans-serif`,i.textAlign=t.align===`right`?`right`:`left`,i.fillText(t.value,t.x*v,(m-t.y)*v));return{bytes:E(r.toDataURL(`image/jpeg`,.92)),width:t,height:n}}toRasterUnicodeBlob(){let e=new TextEncoder,t=[],n=[0],r=0,i=e=>{t.push(e),r+=e.length},a=t=>i(e.encode(t)),o=this.pages.length,s=[];for(let e=0;e<o;e++)s.push(3+e*3);let c=this.pages.map(e=>this.renderPageToJpegBytes(e));a(`%PDF-1.4
`);let l=e=>{n.push(r),e()};l(()=>a(`1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
`)),l(()=>a(`2 0 obj\n<< /Type /Pages /Kids [${s.map(e=>`${e} 0 R`).join(` `)}] /Count ${o} >>\nendobj\n`));for(let t=0;t<o;t++){let n=3+t*3,r=n+1,o=n+2,s=c[t],u=`q ${p.toFixed(2)} 0 0 ${m.toFixed(2)} 0 0 cm /Im0 Do Q\n`,d=e.encode(u).length;l(()=>a(`${n} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p} ${m}] /Resources << /XObject << /Im0 ${o} 0 R >> >> /Contents ${r} 0 R >>\nendobj\n`)),l(()=>a(`${r} 0 obj\n<< /Length ${d} >>\nstream\n${u}endstream\nendobj\n`)),l(()=>{a(`${o} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${s.width} /Height ${s.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${s.bytes.length} >>\nstream\n`),i(s.bytes),a(`
endstream
endobj
`)})}let u=n.length-1,d=r;a(`xref\n0 ${u+1}\n`),a(`0000000000 65535 f 
`);for(let e=1;e<=u;e++)a(`${String(n[e]).padStart(10,`0`)} 00000 n \n`);a(`trailer\n<< /Size ${u+1} /Root 1 0 R >>\nstartxref\n${d}\n%%EOF\n`);let f=new Uint8Array(r),h=0;for(let e of t)f.set(e,h),h+=e.length;return new Blob([f],{type:`application/pdf`})}toType1AsciiBlob(){let e=new TextEncoder,t=[],n=this.pages.length,r=[];for(let e=0;e<n;e++)r.push(5+e*2);t.push(`1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
`),t.push(`2 0 obj\n<< /Type /Pages /Kids [${r.map(e=>`${e} 0 R`).join(` `)}] /Count ${n} >>\nendobj\n`),t.push(`3 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>
endobj
`),t.push(`4 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>
endobj
`);for(let r=0;r<n;r++){let n=5+r*2,i=n+1,a=this.pages[r].map(e=>{if(e.kind===`rect`){let[t,n,r]=e.fillRgb;return`${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)} rg ${e.x.toFixed(2)} ${e.y.toFixed(2)} ${e.width.toFixed(2)} ${e.height.toFixed(2)} re f`}if(e.kind===`line`){let[t,n,r]=e.rgb;return`${e.width.toFixed(2)} w ${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)} RG ${e.x1.toFixed(2)} ${e.y1.toFixed(2)} m ${e.x2.toFixed(2)} ${e.y2.toFixed(2)} l S`}let t=y(e.value),[n,r,i]=e.color,a=e.align===`right`?Math.max(h,e.x-S(t,e.size,e.bold)):e.x;return`BT /${e.bold?`F2`:`F1`} ${e.size} Tf ${n.toFixed(3)} ${r.toFixed(3)} ${i.toFixed(3)} rg 1 0 0 1 ${a.toFixed(2)} ${e.y.toFixed(2)} Tm (${x(t)}) Tj ET`}).join(`
`)+`
`,o=e.encode(a).length;t.push(`${n} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p} ${m}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${i} 0 R >>\nendobj\n`),t.push(`${i} 0 obj\n<< /Length ${o} >>\nstream\n${a}endstream\nendobj\n`)}let i=[],a=[0],o=0,s=t=>{let n=e.encode(t);i.push(n),o+=n.length};s(`%PDF-1.4
`);for(let e of t)a.push(o),s(e);let c=o;s(`xref\n0 ${t.length+1}\n`),s(`0000000000 65535 f 
`);for(let e=1;e<=t.length;e++)s(`${String(a[e]).padStart(10,`0`)} 00000 n \n`);s(`trailer\n<< /Size ${t.length+1} /Root 1 0 R >>\nstartxref\n${c}\n%%EOF\n`);let l=new Uint8Array(o),u=0;for(let e of i)l.set(e,u),u+=e.length;return new Blob([l],{type:`application/pdf`})}toBlob(){return this.unicodeDetected&&typeof document<`u`?this.toRasterUnicodeBlob():this.toType1AsciiBlob()}},O={MARGIN_X:h,PAGE_WIDTH:p,RIGHT_X:p-h,CONTENT_WIDTH:p-h*2};function k(e,t){let n=URL.createObjectURL(e),r=document.createElement(`a`);r.href=n,r.download=t,document.body.appendChild(r),r.click(),r.remove(),setTimeout(()=>URL.revokeObjectURL(n),1e3)}var A=[.086,.231,.133],j=[.153,.38,.196],M=[.851,.643,.016],N=[.35,.32,.28],P=[.953,.969,.949],F=(e,t)=>`${t===`gu`?`₹`:`Rs. `}${e.toLocaleString(`en-IN`,{maximumFractionDigits:2})}`;function I(i){let c=n(),l=c===`gu`,u=new D({unicode:l}),{MARGIN_X:d,RIGHT_X:f,CONTENT_WIDTH:p}=O,m=e.t.bind(e);u.rect(d,u.y-54,p,60,A),u.text(l?m(`brand.name`):`SHREE GANESH AGRO`,d+14,u.y-18,{size:15,bold:!0,color:[1,1,1]}),u.text(m(`brand.tagline`),d+14,u.y-33,{size:8.5,color:[.84,.95,.76]}),u.text(`${m(`brand.address`)} | ${a}`,d+14,u.y-45,{size:7.5,color:[.9,.92,.9]}),u.text(m(`invoice.taxInvoice`),f-14,u.y-18,{size:11.5,bold:!0,color:M,align:`right`}),u.text(i.orderNumber,f-14,u.y-35,{size:9.5,bold:!0,color:[1,1,1],align:`right`}),u.y-=74,u.rect(d,u.y-88,p,92,P);let h=d+12,g=d+p/2+12,_=u.y-14;u.text(m(`invoice.billedAndShippedTo`),h,_,{size:8,bold:!0,color:j}),u.text(i.shippingAddress.fullName,h,_-14,{size:10,bold:!0}),u.text(`${m(`invoice.phone`)}: ${i.shippingAddress.phone}`,h,_-27,{size:8.5,color:N});let v=t(i.shippingAddress.state,null,c),y=l?`તા.`:`Ta:`,b=l?`જિ.`:`Dist:`;u.wrapText(`${i.shippingAddress.addressLine}, ${[i.shippingAddress.city,i.shippingAddress.taluka&&`${y} ${i.shippingAddress.taluka}`,i.shippingAddress.district&&`${b} ${i.shippingAddress.district}`,v].filter(Boolean).join(`, `)} - ${i.shippingAddress.pincode}`,40,8.5).slice(0,3).forEach((e,t)=>{u.text(e,h,_-40-t*11,{size:8.5,color:N})}),u.text(m(`invoice.invoiceDetails`),g,_,{size:8,bold:!0,color:j}),u.text(`${m(`invoice.invoiceNo`)}: ${i.orderNumber}`,g,_-14,{size:9,bold:!0}),u.text(`${m(`invoice.orderDate`)}: ${s(i.orderDate)}`,g,_-27,{size:8.5,color:N}),u.text(`${m(`invoice.orderStatus`)}: ${m(`orders.statuses.${i.status}`)}`,g,_-39,{size:8.5,color:N}),u.text(`${m(`invoice.paymentMethod`)}: ${m(`orders.paymentLabels.${i.paymentMethod}`)} (${m(`orders.paymentStatuses.${i.paymentStatus}`)})`,g,_-51,{size:8.5,color:N}),i.trackingNumber&&u.text(`${i.courierName?`${i.courierName} - `:``}${i.trackingNumber}`,g,_-63,{size:8.5,color:N}),u.y-=108;let x=()=>{u.rect(d,u.y-18,p,22,j);let e=u.y-11;u.text(`#`,d+8,e,{size:8.5,bold:!0,color:[1,1,1]}),u.text(m(`invoice.itemHeader`),d+28,e,{size:8.5,bold:!0,color:[1,1,1]}),u.text(m(`invoice.unitHeader`),d+275,e,{size:8.5,bold:!0,color:[1,1,1]}),u.text(m(`invoice.qtyHeader`),d+360,e,{size:8.5,bold:!0,color:[1,1,1],align:`right`}),u.text(m(`invoice.rateHeader`),d+435,e,{size:8.5,bold:!0,color:[1,1,1],align:`right`}),u.text(m(`invoice.amountHeader`),f-8,e,{size:8.5,bold:!0,color:[1,1,1],align:`right`}),u.y-=26};x(),i.items.forEach((e,n)=>{let i=t(e.name,e.nameGu,c),a=r(e.unit,e.unitGu,c),o=u.wrapText(i,38,9),s=Math.max(22,o.length*12+8),l=u.y;u.ensureSpace(s+10),u.y>l&&x();let p=u.y-10;u.text(String(n+1),d+8,p,{size:8.5,color:N}),o.forEach((e,t)=>{u.text(e,d+28,p-t*11,{size:9,bold:t===0})}),u.text(a.slice(0,16),d+275,p,{size:8.5,color:N}),u.text(String(e.quantity),d+360,p,{size:9,align:`right`}),u.text(F(e.price,c),d+435,p,{size:8.5,align:`right`}),u.text(F(e.subTotal,c),f-8,p,{size:9,bold:!0,align:`right`}),u.y-=s,u.line(d,u.y+4,f,u.y+4)}),u.ensureSpace(95),u.y-=10;let S=f-210;return u.text(`${m(`invoice.subtotal`)}:`,S,u.y,{size:9.5,color:N}),u.text(F(i.subtotal,c),f-8,u.y,{size:9.5,align:`right`}),u.y-=16,u.text(`${m(`invoice.deliveryFee`)}:`,S,u.y,{size:9.5,color:N}),u.text(i.deliveryFee===0?m(`invoice.free`):F(i.deliveryFee,c),f-8,u.y,{size:9.5,align:`right`,color:i.deliveryFee===0?j:N}),u.y-=12,u.line(S,u.y,f,u.y,A,1),u.y-=16,u.rect(S-8,u.y-6,f-S+8,22,P),u.text(`${m(`invoice.grandTotal`)}:`,S,u.y,{size:10.5,bold:!0,color:A}),u.text(F(i.totalAmount,c),f-8,u.y,{size:11,bold:!0,color:A,align:`right`}),u.y-=42,u.ensureSpace(30),u.line(d,u.y+12,f,u.y+12),u.text(`${m(`invoice.thankYouNote`)} (${o} | ${a})`,d,u.y,{size:8,color:N}),u.text(m(`invoice.generatedNote`),d,u.y-12,{size:7.5,color:N}),u.toBlob()}function L(e){k(I(e),`Invoice-${e.orderNumber}.pdf`)}var R=e=>String(e??``).replaceAll(`&`,`&amp;`).replaceAll(`<`,`&lt;`).replaceAll(`>`,`&gt;`).replaceAll(`"`,`&quot;`).replaceAll(`'`,`&#39;`);function z(i){if(typeof document>`u`)return;let l=n(),u=l===`gu`,d=e.t.bind(e),f=u?d(`brand.name`):`SHREE GANESH AGRO`,p=t(i.shippingAddress.state,null,l),m=u?`તા.`:`Ta:`,h=u?`જિ.`:`Dist:`,g=[i.shippingAddress.city,i.shippingAddress.taluka&&`${m} ${i.shippingAddress.taluka}`,i.shippingAddress.district&&`${h} ${i.shippingAddress.district}`,p].filter(Boolean),_=`${i.shippingAddress.addressLine}, ${g.join(`, `)} - ${i.shippingAddress.pincode}`,v=d(`orders.paymentLabels.${i.paymentMethod}`,{defaultValue:i.paymentMethod}),y=d(`orders.paymentStatuses.${i.paymentStatus}`,{defaultValue:i.paymentStatus}),b=d(`orders.statuses.${i.status}`,{defaultValue:i.status}),x=i.items.map((e,n)=>{let i=t(e.name,e.nameGu,l),a=r(e.unit,e.unitGu,l);return`
        <tr>
          <td class="num">${n+1}</td>
          <td class="item-name">${R(i)}</td>
          <td class="muted">${R(a)}</td>
          <td class="right">${R(e.quantity)}</td>
          <td class="right">${R(c(e.price))}</td>
          <td class="right strong">${R(c(e.subTotal))}</td>
        </tr>`}).join(``),S=i.trackingNumber?`<p><span>${R(d(`orders.courierInfo`))}:</span> ${R(`${i.courierName?`${i.courierName} — `:``}${i.trackingNumber}`)}</p>`:``,C=`<!doctype html>
<html lang="${u?`gu`:`en`}">
  <head>
    <meta charset="utf-8" />
    <title>${R(`Invoice-${i.orderNumber}`)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;600;700&display=swap" rel="stylesheet" />
    <style>
      @page { size: A4; margin: 12mm; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 0;
        background: #ffffff;
        color: #1a241b;
        font-family: "Noto Sans Gujarati", "Segoe UI", system-ui, -apple-system, sans-serif;
        font-size: 13px;
        line-height: 1.5;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .sheet {
        max-width: 780px;
        margin: 0 auto;
        border: 1px solid #d5e2d2;
        border-radius: 10px;
        overflow: hidden;
      }
      .header {
        background: #163b22;
        color: #ffffff;
        padding: 18px 22px;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 16px;
        border-bottom: 4px solid #d9a404;
      }
      .brand-title {
        margin: 0;
        font-size: 20px;
        font-weight: 700;
        letter-spacing: 0.02em;
      }
      .brand-tagline {
        margin: 3px 0 0;
        font-size: 12px;
        color: #d6f2c2;
      }
      .brand-meta {
        margin: 4px 0 0;
        font-size: 11px;
        color: rgba(255, 255, 255, 0.85);
      }
      .invoice-badge {
        text-align: right;
        flex-shrink: 0;
      }
      .invoice-label {
        font-size: 12px;
        font-weight: 700;
        color: #d9a404;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .invoice-no {
        margin-top: 4px;
        font-size: 14px;
        font-weight: 700;
        color: #ffffff;
      }
      .body {
        padding: 20px 22px;
      }
      .meta-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        background: #f4f7f2;
        border: 1px solid #dce6d8;
        border-radius: 8px;
        padding: 14px 16px;
        margin-bottom: 18px;
      }
      .meta-title {
        margin: 0 0 6px;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #276132;
      }
      .meta-box p {
        margin: 2px 0;
        font-size: 12px;
        color: #3a3229;
      }
      .meta-box p span {
        color: #5c5347;
      }
      .meta-box .customer-name {
        font-size: 14px;
        font-weight: 700;
        color: #163b22;
      }
      .meta-right {
        text-align: right;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 16px;
        border: 1px solid #dce6d8;
      }
      thead th {
        background: #276132;
        color: #ffffff;
        font-size: 11.5px;
        font-weight: 700;
        padding: 9px 10px;
        text-align: left;
      }
      thead th.right {
        text-align: right;
      }
      tbody td {
        padding: 9px 10px;
        border-top: 1px solid #e6ede3;
        font-size: 12.5px;
        vertical-align: top;
      }
      tbody td.num {
        color: #5c5347;
        width: 34px;
      }
      tbody td.item-name {
        font-weight: 600;
        color: #163b22;
      }
      tbody td.muted {
        color: #5c5347;
        font-size: 12px;
      }
      tbody td.right {
        text-align: right;
        white-space: nowrap;
      }
      tbody td.strong {
        font-weight: 700;
        color: #163b22;
      }
      .totals-wrap {
        display: flex;
        justify-content: flex-end;
        margin-bottom: 16px;
      }
      .totals-box {
        width: 270px;
        border-top: 1px solid #dce6d8;
        padding-top: 8px;
      }
      .total-row {
        display: flex;
        justify-content: space-between;
        font-size: 12.5px;
        padding: 3px 6px;
        color: #4b4237;
      }
      .total-row.free span:last-child {
        color: #276132;
        font-weight: 600;
      }
      .grand-total {
        margin-top: 6px;
        background: #f4f7f2;
        border-top: 2px solid #163b22;
        padding: 8px 8px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 15px;
        font-weight: 700;
        color: #163b22;
      }
      .footer {
        border-top: 1px solid #dce6d8;
        padding-top: 12px;
        text-align: center;
        font-size: 11px;
        color: #5c5347;
      }
      .footer p {
        margin: 2px 0;
      }
    </style>
  </head>
  <body>
    <div class="sheet">
      <div class="header">
        <div>
          <h1 class="brand-title">${R(f)}</h1>
          <p class="brand-tagline">${R(d(`brand.tagline`))}</p>
          <p class="brand-meta">${R(d(`brand.address`))} &bull; ${R(a)} &bull; ${R(o)}</p>
        </div>
        <div class="invoice-badge">
          <div class="invoice-label">${R(d(`invoice.taxInvoice`))}</div>
          <div class="invoice-no">${R(i.orderNumber)}</div>
        </div>
      </div>

      <div class="body">
        <div class="meta-grid">
          <div class="meta-box">
            <h2 class="meta-title">${R(d(`invoice.billedAndShippedTo`))}</h2>
            <p class="customer-name">${R(i.shippingAddress.fullName)}</p>
            <p><span>${R(d(`invoice.phone`))}:</span> ${R(i.shippingAddress.phone)}</p>
            <p>${R(_)}</p>
          </div>
          <div class="meta-box meta-right">
            <h2 class="meta-title">${R(d(`invoice.invoiceDetails`))}</h2>
            <p><span>${R(d(`invoice.invoiceNo`))}:</span> <strong>${R(i.orderNumber)}</strong></p>
            <p><span>${R(d(`invoice.orderDate`))}:</span> ${R(s(i.orderDate))}</p>
            <p><span>${R(d(`invoice.orderStatus`))}:</span> ${R(b)}</p>
            <p><span>${R(d(`invoice.paymentMethod`))}:</span> ${R(`${v} (${y})`)}</p>
            ${S}
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>${R(d(`invoice.itemHeader`))}</th>
              <th>${R(d(`invoice.unitHeader`))}</th>
              <th class="right">${R(d(`invoice.qtyHeader`))}</th>
              <th class="right">${R(d(`invoice.rateHeader`))}</th>
              <th class="right">${R(d(`invoice.amountHeader`))}</th>
            </tr>
          </thead>
          <tbody>
            ${x}
          </tbody>
        </table>

        <div class="totals-wrap">
          <div class="totals-box">
            <div class="total-row">
              <span>${R(d(`invoice.subtotal`))}</span>
              <span>${R(c(i.subtotal))}</span>
            </div>
            <div class="total-row ${i.deliveryFee===0?`free`:``}">
              <span>${R(d(`invoice.deliveryFee`))}</span>
              <span>${i.deliveryFee===0?R(d(`invoice.free`)):R(c(i.deliveryFee))}</span>
            </div>
            <div class="grand-total">
              <span>${R(d(`invoice.grandTotal`))}</span>
              <span>${R(c(i.totalAmount))}</span>
            </div>
          </div>
        </div>

        <div class="footer">
          <p>${R(d(`invoice.thankYouNote`))} (${R(o)} | ${R(a)})</p>
          <p>${R(d(`invoice.generatedNote`))}</p>
        </div>
      </div>
    </div>
  </body>
</html>`;document.querySelectorAll(`iframe[data-sga-print-frame]`).forEach(e=>{e.remove()});let w=document.createElement(`iframe`);w.setAttribute(`data-sga-print-frame`,i.orderNumber),w.setAttribute(`aria-hidden`,`true`),w.style.position=`fixed`,w.style.right=`0`,w.style.bottom=`0`,w.style.width=`0`,w.style.height=`0`,w.style.border=`0`,w.style.visibility=`hidden`,document.body.appendChild(w);let T=w.contentWindow,E=w.contentDocument??T?.document;if(!T||!E){w.remove(),window.print();return}let D=!1,O=()=>{D||(D=!0,w.remove())};T.addEventListener(`afterprint`,O,{once:!0}),window.setTimeout(O,6e4),E.open(),E.write(C),E.close();let k=!1,A=()=>{k||(k=!0,T.focus(),T.print())},j=E.fonts?.ready;j?Promise.race([j,new Promise(e=>window.setTimeout(e,600))]).then(()=>{window.setTimeout(A,60)}):window.setTimeout(A,180)}function B(i){let a=n(),o=a===`gu`,c=new D({unicode:o}),{MARGIN_X:u,RIGHT_X:d,CONTENT_WIDTH:f}=O,p=e.t.bind(e);c.rect(u,c.y-50,f,56,A),c.text(`${o?p(`brand.name`):`SHREE GANESH AGRO`} — ${p(`invoice.salesReportTitle`)}`,u+14,c.y-18,{size:13,bold:!0,color:[1,1,1]}),c.text(`${p(`invoice.reportPeriod`)}: ${i.periodLabel}   |   ${p(`invoice.generatedOn`)}: ${s(new Date().toISOString())}`,u+14,c.y-36,{size:8.5,color:M}),c.y-=68,c.rect(u,c.y-60,f,64,P);let m=c.y-14;c.text(p(`invoice.executiveSummary`),u+12,m,{size:8.5,bold:!0,color:j}),c.text(`${p(`invoice.totalOrders`)}: ${i.summary.totalOrders}`,u+12,m-16,{size:9.5,bold:!0}),c.text(`${p(`invoice.deliveredOrders`)}: ${i.summary.deliveredOrders}  |  ${p(`invoice.cancelledOrders`)}: ${i.summary.cancelledOrders}`,u+12,m-30,{size:8.5,color:N}),c.text(`${p(`invoice.itemsSold`)}: ${i.summary.totalItemsSold}  |  ${p(`invoice.avgOrderValue`)}: ${F(i.summary.averageOrderValue,a)}`,u+12,m-42,{size:8.5,color:N}),c.text(`${p(`invoice.grossRevenue`)}: ${F(i.summary.grossRevenue,a)}`,d-12,m-16,{size:10,bold:!0,color:A,align:`right`}),c.text(`${p(`invoice.deliveredRevenue`)}: ${F(i.summary.deliveredRevenue,a)}`,d-12,m-32,{size:9.5,bold:!0,color:j,align:`right`}),c.y-=78,i.topProducts.length>0&&(c.ensureSpace(50),c.text(p(`invoice.topSellingProducts`),u,c.y,{size:10,bold:!0,color:A}),c.y-=10,c.rect(u,c.y-16,f,18,j),c.text(p(`invoice.itemHeader`),u+8,c.y-10,{size:8.5,bold:!0,color:[1,1,1]}),c.text(p(`invoice.qtyHeader`),u+365,c.y-10,{size:8.5,bold:!0,color:[1,1,1],align:`right`}),c.text(p(`invoice.revenueHeader`),d-8,c.y-10,{size:8.5,bold:!0,color:[1,1,1],align:`right`}),c.y-=24,i.topProducts.slice(0,10).forEach(e=>{c.ensureSpace(20);let n=t(e.name,e.nameGu,a),i=r(e.unit,e.unitGu,a);c.text(`${n.slice(0,44)} (${i})`,u+8,c.y-8,{size:8.5}),c.text(String(e.quantitySold),u+365,c.y-8,{size:8.5,align:`right`}),c.text(F(e.revenue,a),d-8,c.y-8,{size:8.5,bold:!0,align:`right`}),c.y-=18,c.line(u,c.y+4,d,c.y+4)}),c.y-=14),c.ensureSpace(50),c.text(`${p(`invoice.orderLedger`)} (${i.orders.length})`,u,c.y,{size:10,bold:!0,color:A}),c.y-=10;let h=()=>{c.rect(u,c.y-16,f,18,j);let e=c.y-10;c.text(p(`admin.orders.orderCol`),u+6,e,{size:8,bold:!0,color:[1,1,1]}),c.text(p(`admin.orders.dateCol`),u+122,e,{size:8,bold:!0,color:[1,1,1]}),c.text(p(`invoice.customerHeader`),u+195,e,{size:8,bold:!0,color:[1,1,1]}),c.text(p(`invoice.paymentMethod`),u+330,e,{size:8,bold:!0,color:[1,1,1]}),c.text(p(`common.status`),u+410,e,{size:8,bold:!0,color:[1,1,1]}),c.text(p(`invoice.amountHeader`),d-6,e,{size:8,bold:!0,color:[1,1,1],align:`right`}),c.y-=24};return h(),i.orders.forEach(t=>{let n=c.y;c.ensureSpace(20),c.y>n&&h();let r=c.y-8;c.text(t.orderNumber,u+6,r,{size:7.5,bold:!0}),c.text(l(t.createdAt),u+122,r,{size:7.5,color:N}),c.text(t.customerName.slice(0,20),u+195,r,{size:8});let i=t.paymentMethod===`COD`||t.paymentMethod===`ONLINE`?p(`orders.paymentLabels.${t.paymentMethod}`):t.paymentMethod;c.text(i.slice(0,14),u+330,r,{size:7.5,color:N});let o=t.status in e.getResourceBundle(a,`translation`).orders.statuses?p(`orders.statuses.${t.status}`):t.status;c.text(o.slice(0,15),u+410,r,{size:7.5,bold:!0}),c.text(F(t.totalAmount,a),d-6,r,{size:8,bold:!0,align:`right`}),c.y-=17,c.line(u,c.y+4,d,c.y+4)}),c.toBlob()}function V(e){let t=new Date().toISOString().slice(0,10);k(B(e),`SGA-Sales-Report-${t}.pdf`)}var H=e=>`"${String(e??``).replaceAll(`"`,`""`)}"`;function U(t){let n=e.t.bind(e),r=[n(`invoice.invoiceNo`),n(`invoice.orderDate`),n(`invoice.customerHeader`),n(`checkout.cityVillage`),n(`checkout.state`),n(`invoice.qtyHeader`),n(`invoice.paymentMethod`),n(`invoice.paymentStatus`),n(`invoice.orderStatus`),n(`invoice.grandTotal`)],i=t.orders.map(e=>[e.orderNumber,s(e.createdAt),e.customerName,e.city,e.state,e.itemCount,n(`orders.paymentLabels.${e.paymentMethod}`,{defaultValue:e.paymentMethod}),n(`orders.paymentStatuses.${e.paymentStatus}`,{defaultValue:e.paymentStatus}),n(`orders.statuses.${e.status}`,{defaultValue:e.status}),e.totalAmount]),a=[r.map(H).join(`,`),...i.map(e=>e.map(H).join(`,`))].join(`\r
`);k(new Blob([`﻿`+a],{type:`text/csv;charset=utf-8;`}),`SGA-Sales-Report-${new Date().toISOString().slice(0,10)}.csv`)}export{V as a,f as c,U as i,d as l,B as n,z as o,L as r,k as s,I as t,u};