# ritaglia le foglie intere dalle scansioni d'erbario (CC0) e le raddrizza: picciolo in basso, punta in alto. python3 -I foglie_ritaglia.py
import json, numpy as np
from PIL import Image, ImageDraw, ImageOps
Image.MAX_IMAGE_PIXELS=None
from scipy import ndimage as nd
D='/home/claude/w19/foglie/grandi/'; OUT='/home/claude/w19/foglie/tagli/'
import os; os.makedirs(OUT,exist_ok=True)
# nome: scansione, contorno (frazioni dell'immagine), picciolo, punta, strisce di nastro da togliere, altezza di lavoro
F={
# betulla (Betula pendula): MT00292215, Herbier Marie-Victorin, Université de Montréal
'b1':('betulla_37',[(.822,.402),(.845,.383),(.868,.375),(.91,.376),(.925,.39),(.945,.408),(.965,.422),(.995,.436),(.955,.444),(.925,.453),(.895,.46),(.872,.466),(.845,.458),(.826,.437)],(.829,.411),(.988,.4365),[]),
'b2':('betulla_37',[(.673,.300),(.69,.311),(.703,.323),(.718,.336),(.735,.343),(.742,.356),(.766,.37),(.772,.384),(.758,.4),(.735,.41),(.712,.415),(.694,.4195),(.665,.417),(.64,.407),(.622,.392),(.611,.372),(.618,.352),(.636,.342),(.652,.333),(.657,.316)],(.6895,.4185),(.675,.303),[]),
'b3':('betulla_37',[(.746,.487),(.758,.473),(.785,.458),(.812,.457),(.836,.471),(.86,.487),(.873,.505),(.9,.528),(.86,.534),(.828,.54),(.8,.553),(.778,.548),(.755,.528),(.747,.508)],(.75,.489),(.896,.5285),[]),
'b4':('betulla_37',[(.5045,.7045),(.519,.692),(.545,.683),(.565,.687),(.583,.705),(.597,.72),(.611,.749),(.58,.747),(.553,.754),(.525,.745),(.509,.727)],(.5055,.7045),(.6065,.7475),[]),
'b7':('betulla_37',[(.0935,.816),(.13,.795),(.155,.78),(.19,.768),(.213,.779),(.225,.793),(.2105,.822),(.193,.845),(.165,.838),(.14,.833)],(.2235,.7905),(.0965,.8155),[]),
'b9':('betulla_37',[(.366,.573),(.378,.589),(.40,.589),(.432,.593),(.442,.605),(.452,.62),(.455,.64),(.46,.651),(.45,.667),(.42,.667),(.385,.684),(.349,.69),(.312,.675),(.294,.656),(.297,.633),(.312,.617),(.322,.6),(.343,.592),(.358,.583)],(.3475,.6865),(.367,.577),[]),
# acero di monte (Acer pseudoplatanus): L.2079914, L.2071044, L.2079932, Naturalis
'a1':('acero_1',[(.522,.2625),(.548,.2555),(.585,.268),(.582,.252),(.602,.244),(.632,.235),(.657,.216),(.672,.232),(.69,.24),(.697,.268),(.72,.272),(.745,.267),(.79,.263),(.78,.285),(.77,.31),(.755,.327),(.796,.342),(.745,.355),(.72,.369),(.68,.364),(.655,.352),(.648,.345),(.61,.36),(.57,.367),(.505,.362),(.545,.34),(.53,.33),(.518,.31),(.512,.285)],(.6535,.347),(.6585,.2205),[[(.59,.2445),(.72,.2445),(.72,.2625),(.59,.2625)]]),
'a2':('acero_13',[(.5,.395),(.52,.393),(.6,.404),(.645,.425),(.678,.455),(.69,.49),(.715,.458),(.77,.435),(.86,.43),(.866,.455),(.875,.505),(.86,.535),(.83,.556),(.875,.592),(.845,.615),(.79,.627),(.71,.633),(.66,.62),(.638,.597),(.62,.615),(.58,.63),(.51,.64),(.46,.628),(.42,.618),(.45,.59),(.415,.573),(.395,.545),(.34,.497),(.385,.488),(.44,.488),(.5,.492),(.48,.462),(.495,.43)],(.6375,.597),(.565,.4),[[(.46,.475),(.455,.462),(.66,.400),(.675,.416)],[(.703,.448),(.728,.442),(.87,.548),(.84,.566)]]),
'a3':('acero_19',[(.35,.447),(.395,.458),(.44,.452),(.485,.468),(.52,.49),(.54,.468),(.565,.443),(.59,.458),(.605,.49),(.63,.488),(.632,.52),(.618,.545),(.678,.529),(.66,.567),(.63,.592),(.59,.604),(.556,.607),(.548,.62),(.52,.65),(.48,.653),(.435,.638),(.415,.615),(.35,.61),(.36,.59),(.295,.562),(.35,.552),(.395,.553),(.365,.525),(.352,.5),(.37,.488)],(.5555,.6065),(.45,.456),[[(.34,.5),(.33,.485),(.43,.445),(.44,.46)]]),
'a4':('acero_19',[(.698,.577),(.74,.59),(.785,.61),(.795,.585),(.83,.558),(.854,.538),(.872,.555),(.898,.57),(.903,.612),(.935,.603),(.97,.594),(.958,.622),(.945,.64),(.93,.66),(.948,.675),(.905,.683),(.88,.678),(.845,.683),(.80,.698),(.77,.7),(.755,.69),(.698,.67),(.73,.66),(.695,.648),(.695,.625),(.71,.612)],(.8455,.683),(.8535,.542),[[(.785,.583),(.905,.583),(.905,.597),(.785,.597)]]),
# robinia (Robinia pseudoacacia): L.2044058, WAG.1042567, Naturalis
'r1':('robinia_47',[(.51,.285),(.56,.285),(.565,.32),(.59,.322),(.592,.345),(.592,.362),(.6,.375),(.603,.395),(.602,.42),(.6,.44),(.6,.455),(.57,.475),(.5,.482),(.488,.488),(.462,.505),(.452,.506),(.468,.49),(.41,.49),(.41,.455),(.42,.445),(.405,.41),(.4,.39),(.4,.37),(.42,.345),(.42,.32),(.455,.3),(.48,.295),(.505,.318)],(.459,.504),(.543,.29),[]),
'r2':('robinia_47',[(.4,.53),(.46,.536),(.488,.534),(.488,.505),(.53,.505),(.545,.53),(.55,.5),(.59,.497),(.62,.488),(.66,.492),(.66,.51),(.7,.495),(.73,.5),(.77,.498),(.808,.505),(.81,.53),(.86,.528),(.888,.535),(.885,.56),(.85,.578),(.892,.61),(.888,.643),(.85,.648),(.79,.62),(.77,.642),(.72,.638),(.67,.635),(.62,.622),(.61,.6),(.645,.553),(.6,.55),(.505,.549),(.505,.58),(.465,.583),(.458,.565),(.475,.547),(.4,.538)],(.408,.5345),(.88,.635),[]),
'r3':('robinia_28',[(.645,.02),(.72,.02),(.79,.065),(.785,.11),(.783,.165),(.80,.17),(.80,.21),(.765,.225),(.765,.26),(.74,.30),(.715,.335),(.68,.365),(.625,.362),(.607,.385),(.605,.412),(.592,.42),(.575,.455),(.565,.455),(.578,.42),(.55,.405),(.55,.385),(.592,.375),(.54,.345),(.538,.28),(.55,.23),(.575,.18),(.61,.18),(.645,.172),(.578,.11),(.58,.08),(.64,.09),(.655,.1),(.65,.06)],(.572,.452),(.675,.0255),[[(.63,.052),(.79,.052),(.79,.08),(.63,.08)],[(.525,.262),(.525,.245),(.83,.2),(.83,.215)]])
}
fogli=[]
for n,(src,P,b,t,T) in F.items():
    im=ImageOps.exif_transpose(Image.open(D+src+'.jpg')).convert('RGB'); W,H=im.size; x0=max(0,min(p[0] for p in P)-.01); x1=min(1,max(p[0] for p in P)+.01); y0=max(0,min(p[1] for p in P)-.01); y1=min(1,max(p[1] for p in P)+.01); B=(int(x0*W),int(y0*H),int(x1*W),int(y1*H)); c=im.crop(B); k=1.0
    if max(c.size)<900: k=900/max(c.size); c=c.resize((round(c.width*k),round(c.height*k)),Image.LANCZOS)
    if max(c.size)>1500: q=1500/max(c.size); c=c.resize((round(c.width*q),round(c.height*q)),Image.LANCZOS); k*=q
    q=lambda p:((p[0]*W-B[0])*k,(p[1]*H-B[1])*k); m=Image.new('L',c.size,0); ImageDraw.Draw(m).polygon([q(p) for p in P],fill=1); poli=np.asarray(m)>0; a=np.asarray(c).astype(float); l=a@[.3,.6,.1]
    # soglia fra carta e foglia (Otsu sul contorno allargato)
    v=l[poli]; h,e=np.histogram(l,bins=128,range=(0,256)); w=np.cumsum(h); mu=np.cumsum(h*(e[:-1]+1)); tot=w[-1]; s=(mu[-1]*w/tot-mu)**2/np.maximum(1,w*(tot-w)); th=e[np.argmax(s)]; th=min(th,np.median(v)+0.62*(np.percentile(l,97)-np.median(v))); fo=poli&(l<th)
    nastro=np.zeros_like(poli); pieni=np.zeros_like(poli); T0=T; T=[z for z in T if z[0]!='pieno']
    for z in T0:
        if z[0]=='pieno':
            i=Image.new('L',c.size,0); ImageDraw.Draw(i).polygon([q(p) for p in z[1]],fill=1); pieni|=np.asarray(i)>0
    for z in T:
        i=Image.new('L',c.size,0); ImageDraw.Draw(i).polygon([q(p) for p in z],fill=1); nastro|=np.asarray(i)>0
    # sotto il nastro la foglia continua: si chiude il buco solo lì
    if T: r=int(.035*max(c.size)); y,x=np.ogrid[-r:r+1,-r:r+1]; fo|=nastro&poli&nd.binary_closing(np.pad(fo,r),structure=x*x+y*y<=r*r)[r:-r,r:-r]
    fo|=pieni; fo=nd.binary_opening(fo,iterations=1); lab,nl=nd.label(nd.binary_dilation(fo,iterations=6 if n[0]=='r' else 2)); z=nd.sum(fo,lab,range(1,nl+1)); buone=[i+1 for i in range(nl) if z[i]>(.012 if n[0]=='r' else .5)*z.max()]; fo&=np.isin(lab,buone)
    if n[0]!='r': core=nd.binary_erosion(fo,iterations=7); lab,nl=nd.label(core); z=nd.sum(core,lab,range(1,nl+1)); fo&=nd.binary_dilation(lab==1+int(np.argmax(z)),iterations=11)
    buchi=nd.binary_fill_holes(fo)&~fo; lb,nb=nd.label(buchi); zb=nd.sum(buchi,lb,range(1,nb+1)) if nb else []; 
    for i in range(nb):
        if zb[i]<.0025*fo.sum(): fo[lb==i+1]=True
    # colore: dove c'era nastro o carta si prende da intorno
    male=fo&((l>th-8)|(nastro&(l>np.median(v)+14))); male=nd.binary_dilation(male,iterations=4)&fo if T else male; male|=nd.binary_dilation(pieni,iterations=5)&fo; buono=fo&~male&nd.binary_erosion(fo,iterations=2); ix=nd.distance_transform_edt(~buono,return_distances=False,return_indices=True); pieno=a[ix[0],ix[1]]; sf=np.stack([nd.gaussian_filter(pieno[...,j],3) for j in range(3)],-1); rng=np.random.default_rng(7); sf*=1+.05*nd.gaussian_filter(rng.standard_normal(l.shape),1.2)[...,None]*2.5; col=np.where(male[...,None],sf,pieno)
    al=nd.gaussian_filter(fo.astype(float),1.1); al=np.clip((al-.35)/.4,0,1)
    im2=Image.fromarray(np.dstack([np.clip(col,0,255),al*255]).astype('uint8'),'RGBA'); (bx,by),(tx,ty)=q(b),q(t); ang=np.degrees(np.arctan2(tx-bx,by-ty)); r=im2.rotate(ang,expand=True,resample=Image.BICUBIC); bb=r.getchannel('A').point(lambda v:255 if v>70 else 0).getbbox(); r=r.crop(bb); r.save(OUT+n+'.png'); print(n,src,r.size,'nastro' if T else '',f'soglia {th:.0f} media {np.median(v):.0f}'); fogli.append((n,r))
S=Image.new('RGB',(sum(int(r.width*330/r.height)+8 for _,r in fogli)//2+260,680),(150,160,200)); x=y=0
for n,r in fogli:
    t=r.resize((max(1,int(r.width*330/r.height)),330),Image.LANCZOS)
    if x+t.width>S.width: x=0; y+=340
    S.paste(t,(x,y),t); x+=t.width+8
S.save('/home/claude/w19/foglie/tagli.jpg',quality=88); print(S.size)
