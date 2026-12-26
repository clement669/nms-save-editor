"""Essais du serveur sur une copie de sauvegarde : python -I essais/moteur.py <dossier contenant save5.hg et mf_save5.hg>"""
import sys,os,json,shutil,subprocess,tempfile,urllib.request,urllib.error,struct,time,hashlib
import lz4.block
src=sys.argv[1];R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));T=tempfile.mkdtemp();D=T+'/st_1';C=T+'/copies';shutil.copytree(src,D)
for f in os.listdir(D):os.chmod(D+'/'+f,0o644)
F=D+'/save5.hg';KEY='k'*20
def raw(f):
    b=open(f,'rb').read();o=0;t=b''
    while o<len(b):
        m,c,d,_=struct.unpack_from('<IIII',b,o);assert m==0xFEEDA1E5;t+=lz4.block.decompress(b[o+16:o+16+c],uncompressed_size=d);o+=16+c
    return t
env=dict(os.environ,DOTNET_ROOT='/home/user/dotnet')
p=subprocess.Popen([os.environ.get('APPLI',R+'/bin/Debug/net10.0/EditeurSauvegardeNMS'),'--dossier',D,'--copies',C,'--cle',KEY,'--sans-fenetre','--rester'],stdout=subprocess.PIPE,text=True,env=env)
U=p.stdout.readline().strip().split('/#')[0]
def req(path,data=None,h=None):
    r=urllib.request.Request(U+path,None if data is None else json.dumps(data).encode(),{'X-Cle':KEY,**(h or {})})
    try:
        with urllib.request.urlopen(r) as x:return x.status,x.read()
    except urllib.error.HTTPError as e:return e.code,e.read()
n=0
def ok(nom,v):
    global n;n+=not v;print('ok ' if v else 'KO ',nom)
try:
    avant=raw(F);sha=hashlib.sha256(open(F,'rb').read()).hexdigest()
    ok('refus sans clé',req('/api/parties',h={'X-Cle':'x'})[0]==403)
    ok('refus autre hôte',req('/',h={'Host':'exemple.com'})[0]==403)
    s,l=req('/api/parties');l=json.loads(l);ok('liste '+str(l['parties'][0]['nom']),len(l['parties'])==1);I=l['parties'][0]['id']
    def ouvrir():
        d=json.loads(req('/api/partie/'+I)[1].decode('utf8','replace'));return d['empreinte'],d['donnees']['BaseContext']['PlayerStateData'],d['donnees']
    e,P,d0=ouvrir()
    def ecrire(ch,emp=None):
        s,r=req('/api/partie/'+I,{'empreinte':emp or ouvrir()[0],'changements':ch});return s,json.loads(r)
    s,r=ecrire([]);ok('sans changement : contenu identique octet pour octet',s==200 and raw(F)==avant)
    ok('copie de sécurité exacte',hashlib.sha256(open(r['copie']+'/save5.hg','rb').read()).hexdigest()==sha)
    a=open(src+'/mf_save5.hg','rb').read();ok('taille du fichier mf',len(a)==os.path.getsize(D+'/mf_save5.hg'))
    ok('refus si le fichier a changé',ecrire([],'00')[0]==409)
    for nom,c in{'classe':[{'quoi':'vaisseau','i':0,'classe':'Z'}],'emplacement vide':[{'quoi':'vaisseau','i':9,'nom':'x'}],'nom vide':[{'quoi':'vaisseau','i':0,'nom':' '}],'stat':[{'quoi':'vaisseau','i':0,'stats':{'SHIP_DAMAGE':1e9}}],'stat inconnue':[{'quoi':'vaisseau','i':0,'stats':{'ABC':1}}],'chemin':[{'quoi':'inventaire','ou':'Pets','ouvertes':[],'objets':[],'surcharges':[]}],'inconnu':[{'quoi':'zzz'}]}.items():
        av=open(F,'rb').read();s,r=ecrire(c);ok('refus '+nom+' : '+r['erreur'][:60],s==409 and open(F,'rb').read()==av)
    ch=[{'quoi':'vaisseau','i':2,'nom':'Étoile « Ω » 星','classe':'A','stats':{'SHIP_DAMAGE':75,'SHIP_AGILE':30.5}},{'quoi':'outil','i':1,'nom':'Bâton'},{'quoi':'vaisseauActuel','i':0},{'quoi':'outilActuel','i':1}]
    s,r=ecrire(ch);ok('noms, classes, stats',s==200);_,Q,d1=ouvrir();v=Q['ShipOwnership'][2]
    ok('nom accentué relu',v['Name']==ch[0]['nom'] and Q['Multitools'][1]['Name']=='Bâton')
    ok('classe et stats dans les deux inventaires',all(v[k]['Class']['InventoryClass']=='A' and v[k]['BaseStatValues'][0]['Value']==75 and v[k]['BaseStatValues'][3]['Value']==30.5 for k in('Inventory','Inventory_TechOnly')))
    ok('vaisseau et outil actuels',Q['PrimaryShip']==0 and Q['ActiveMultioolIndex']==1 and Q['WeaponInventory']==Q['Multitools'][1]['Store'] and Q['CurrentWeapon']['Filename']==Q['Multitools'][1]['Resource']['Filename'] and Q['CurrentWeapon']['GenerationSeed']==Q['Multitools'][1]['Seed'])
    def diff(a,b,p='',o=None):
        o=[] if o is None else o
        if type(a)!=type(b):o.append(p)
        elif isinstance(a,dict):
            for k in a.keys()|b.keys():diff(a.get(k),b.get(k),p+'/'+k,o)
        elif isinstance(a,list) and len(a)==len(b):
            for i,(x,y) in enumerate(zip(a,b)):diff(x,y,p+'/'+str(i),o)
        elif a!=b:o.append(p)
        return o
    L=sorted({'/'.join(x.split('/')[3:6]) for x in diff(d0,d1)});ok('rien d’autre n’a bougé : '+', '.join(L),all(x.startswith(('ShipOwnership/2','Multitools/1','PrimaryShip','ActiveMult','WeaponInv','CurrentWeapon')) for x in L))
    # Inventaire : échange, retrait, quantité, ajouts, cases
    inv=Q['ShipOwnership'][0]['Inventory'];S=inv['Slots'];pos=lambda x:[x['Index']['X'],x['Index']['Y']]
    ob=[{'de':i,'en':pos(x)} for i,x in enumerate(S)][:-1];ob[0]['en'],ob[1]['en']=ob[1]['en'],ob[0]['en'];ob[2]['q']=3
    occ={tuple(o['en']) for o in ob};lib=[(x,y) for y in range(12) for x in range(10) if (x,y) not in occ]
    ouv=[[x,y] for y in range(12) for x in range(10)]
    inv_ch={'quoi':'inventaire','ou':'ShipOwnership.0.Inventory','objets':ob+[{'id':'COMPUTER','q':20,'en':lib[0]},{'id':'FUEL1','q':9999,'en':lib[1]}],'ouvertes':ouv,'surcharges':[]}
    s,r=ecrire([inv_ch]);ok('inventaire '+str(r),s==200);Z=ouvrir()[1]['ShipOwnership'][0]['Inventory']
    ok('objets',len(Z['Slots'])==len(S)+1 and Z['Slots'][0]['Id']==S[0]['Id'] and pos(Z['Slots'][0])==pos(S[1]) and Z['Slots'][2]['Amount']==3 and Z['Slots'][-2]['MaxAmount']==20 and Z['Slots'][-1]['Type']['InventoryType']=='Substance' and len(Z['ValidSlotIndices'])==120)
    t=Q['ShipOwnership'][3]['Inventory_TechOnly'];pr={tuple(pos(x)) for x in t['Slots']};lib=[(x,y) for y in range(6) for x in range(10) if (x,y) not in pr]
    s,r=ecrire([{'quoi':'inventaire','ou':'ShipOwnership.3.Inventory_TechOnly','taille':[10,6],'objets':[{'de':i,'en':pos(x)} for i,x in enumerate(t['Slots'])]+[{'id':'UP_HYP4','en':lib[0]}],'ouvertes':[[x,y] for y in range(6) for x in range(10)],'surcharges':[[0,0],[1,0]]}])
    Z=ouvrir()[1]['ShipOwnership'][3]['Inventory_TechOnly'] if s==200 else r;ok('technologie : '+str(Z['Slots'][-1]) if s==200 else str(r),s==200 and Z['Slots'][-1]['Id'].startswith('^UP_HYP4#') and len(Z['Slots'][-1]['Id'])==14 and len(Z['SpecialSlots'])==2)
    for nom,m in{'doublon':{'objets':[{'de':0,'en':[0,0]},{'de':1,'en':[0,0]}]},'origine double':{'objets':[{'de':0,'en':[0,0]},{'de':0,'en':[1,0]}]},'trop grand':{'taille':[11,12]},'hors grille':{'objets':[{'de':0,'en':[10,0]}]},'quantité':{'objets':[{'id':'COMPUTER','q':21,'en':[0,0]}]},'objet inconnu':{'objets':[{'id':'ZZZ','en':[0,0]}]}}.items():
        s,r=ecrire([{**inv_ch,**m}]);ok('refus '+nom+' : '+r['erreur'],s==409)
    c=json.loads(req('/api/copies')[1]);ok(str(len(c))+' copies',len(c)==4);s,r=req('/api/copies',{'nom':c[-1]['nom']});ok('restauration à l’identique',s==200 and hashlib.sha256(open(F,'rb').read()).hexdigest()==sha and open(D+'/mf_save5.hg','rb').read()==a)
    ok('refus copie hors dossier',req('/api/copies',{'nom':'../st_1'})[0]==409)
    # Multi-outils : ajout dans une place libre, bâton par pièces, changement d'apparence
    _,P,d0=ouvrir();vide=next(i for i,t in enumerate(P['Multitools']) if not t['Seed'][0]);st={'WEAPON_DAMAGE':20,'WEAPON_MINING':40.5,'WEAPON_SCAN':90}
    bat={'modele':'staff','graine':'0x1A2B3C4D5E6F7081','pieces':['STAFF_HEAD_5A','STAFF_CORE_5','STAFF_POLE_7']};no={'quoi':'nouvelOutil','i':vide,'nom':'Bâton d’essai','classe':'S','stats':st,'apparence':bat}
    eq={'quoi':'inventaire','ou':f'Multitools.{vide}.Store','objets':[{'id':x,'en':[i,0]} for i,x in enumerate(('LASER','SCAN1','SCANBINOC1','BOLT','TERRAINEDITOR'))],'ouvertes':[[x,y] for y in range(6) for x in range(10)],'surcharges':[[0,0]]}
    A=lambda **k:[{**no,'apparence':{**bat,**k}}]
    for nom,c in{'place prise':[{**no,'i':0}],'place inexistante':[{**no,'i':99}],'modèle inconnu':A(modele='../X'),'pièce inconnue':A(pieces=['STAFF_HEAD_9','STAFF_CORE_5','STAFF_POLE_7']),'pièces dans le désordre':A(pieces=['STAFF_CORE_5','STAFF_HEAD_5','STAFF_POLE_7']),'pièces sur un autre modèle':A(modele='royal'),'cœur 5A':A(pieces=['STAFF_HEAD_5','STAFF_CORE_5A','STAFF_POLE_7']),'numéro':A(graine='0xZ'),'numéro nul':A(graine='0x0'),'outil sans classe':[{k:v for k,v in no.items() if k!='classe'}],'apparence sur place vide':[{'quoi':'outil','i':vide,'apparence':bat}]}.items():
        av=open(F,'rb').read();s,r=ecrire(c);ok('refus '+nom+' : '+r['erreur'][:60],s==409 and open(F,'rb').read()==av)
    s,r=ecrire([no,eq]);ok('outil ajouté '+str(r)[:80],s==200);_,Q,d1=ouvrir();t=Q['Multitools'][vide];m=P['Multitools'][0]
    ok('même structure qu’un outil du jeu',sorted(t)==sorted(m) and sorted(t['Store'])==sorted(m['Store']) and [sorted(x) for x in t['Store']['Slots'][:1]]==[sorted(m['Store']['Slots'][0])] and t['ScreenData']==m['ScreenData'] and t['Layout']==m['Layout'])
    ok('modèle, pièces, numéro, classe, stats',t['Resource']['Filename'].endswith('/STAFFMULTITOOL.SCENE.MBIN') and t['CustomisationData']['DescriptorGroups']==['^'+x for x in bat['pieces']] and t['Seed']==[True,bat['graine']] and t['Store']['Class']['InventoryClass']=='S' and {x['BaseStatID'][1:]:x['Value'] for x in t['Store']['BaseStatValues']}==st and len(t['Store']['Slots'])==5 and len(t['Store']['ValidSlotIndices'])==60)
    L=sorted({'/'.join(x.split('/')[3:5]) for x in diff(d0,d1)});ok('ajout : rien d’autre n’a bougé : '+str(L),L==[f'Multitools/{vide}'])
    s,r=ecrire([{'quoi':'outil','i':0,'apparence':{'modele':'royal','graine':'0xABC'}}]);_,Z,d2=ouvrir();y=Z['Multitools'][0];L=sorted({'/'.join(x.split('/')[3:7]) for x in diff(d1,d2)})
    ok('apparence changée, équipement gardé '+str(L),s==200 and y['Resource']['Filename'].endswith('/ROYALMULTITOOL.SCENE.MBIN') and y['Seed']==[True,'0xABC'] and y['Store']==Q['Multitools'][0]['Store'] and all(x.startswith(('Multitools/0/Resource','Multitools/0/Seed','Multitools/0/Custom','CurrentWeapon')) for x in L))
    s,r=ecrire([{'quoi':'outilActuel','i':vide}]);Z=ouvrir()[1];ok('nouvel outil pris en main',s==200 and Z['ActiveMultioolIndex']==vide and Z['WeaponInventory']==t['Store'] and Z['CurrentWeapon']['Filename']==t['Resource']['Filename'])
    # Cargo, véhicules, objets envoyés d'un inventaire à l'autre
    _,P,d0=ouvrir();s,r=ecrire([{'quoi':'cargo','nom':'Cargo d’essai','classe':'B','stats':{'FREI_HYPERDRIVE':19,'FREI_FLEET':20}},{'quoi':'vehicule','i':0,'nom':'Tout-terrain'}]);_,Q,d1=ouvrir()
    L=sorted({'/'.join(x.split('/')[3:6]) for x in diff(d0,d1)});ok('cargo et véhicule : '+str(L),s==200 and Q['PlayerFreighterName']=='Cargo d’essai' and Q['VehicleOwnership'][0]['Name']=='Tout-terrain' and all(Q[k]['Class']['InventoryClass']=='B' and [x['Value'] for x in Q[k]['BaseStatValues']]==[19,20] for k in('FreighterInventory','FreighterInventory_TechOnly')) and all(x.startswith(('PlayerFreighterName','TeleportEndpoints/','VehicleOwnership/0/Name','FreighterInventory/Class','FreighterInventory/BaseStat','FreighterInventory_TechOnly/Class','FreighterInventory_TechOnly/BaseStat')) for x in L))
    def tel(ou,sauf=(),plus=(),X=None):
        v=X or Q
        for k in ou.split('.'):v=v[int(k)] if k.isdigit() else v[k]
        return {'quoi':'inventaire','ou':ou,'objets':[{'de':i,'en':pos(x)} for i,x in enumerate(v['Slots']) if i not in sauf]+list(plus),'ouvertes':[pos({'Index':x}) for x in v['ValidSlotIndices']],'surcharges':[pos(x) for x in v['SpecialSlots'] if x['Type']['InventorySpecialSlotType']=='TechBonus']}
    def trou(v):p={tuple(pos(x)) for x in v['Slots']};return next([x['X'],x['Y']] for x in v['ValidSlotIndices'] if (x['X'],x['Y']) not in p)
    s1='Chest10Inventory';c1='FreighterInventory';k=next(i for i,x in enumerate(Q[s1]['Slots']) if x['Type']['InventoryType']=='Substance');e1={'de':k,'dou':s1,'en':trou(Q[c1])};mod=next(i for i,x in enumerate(Q['ShipOwnership'][0]['Inventory_TechOnly']['Slots']) if '#' in x['Id']);t0,t1='ShipOwnership.0.Inventory_TechOnly','ShipOwnership.1.Inventory_TechOnly';e2={'de':mod,'dou':t0,'en':trou(Q['ShipOwnership'][1]['Inventory_TechOnly'])}
    for nom,c in{'objet dédoublé':[tel(s1),tel(c1,plus=[e1])],'source absente':[tel(c1,plus=[e1])],'objet pris deux fois':[tel(s1,[k]),tel(c1,plus=[e1,{**e1,'en':[pos({'Index':x}) for x in Q[c1]['ValidSlotIndices'] if pos({'Index':x}) not in [e1['en']]+[pos(y) for y in Q[c1]['Slots']]][0]}])],'module dans une soute':[tel(t0,[mod]),tel(c1,plus=[{**e2,'en':e1['en']}])],'pile dans les technologies':[tel(s1,[k]),tel(t1,plus=[{**e1,'en':e2['en']}])],'même inventaire deux fois':[tel(s1),tel(s1)],'cargo sans nom':[{'quoi':'cargo','nom':''}]}.items():
        av=open(F,'rb').read();s,r=ecrire(c);ok('refus '+nom+' : '+r['erreur'][:60],s==409 and open(F,'rb').read()==av)
    def tout(X):return sorted((x['Id'],x['Amount']) for v in[X[s1],X[c1],X['ShipOwnership'][0]['Inventory_TechOnly'],X['ShipOwnership'][1]['Inventory_TechOnly']] for x in v['Slots'])
    s,r=ecrire([tel(s1,[k]),tel(c1,plus=[e1]),tel(t0,[mod]),tel(t1,plus=[e2])]);Z=ouvrir()[1];a1,b1=Q[s1]['Slots'][k],Z[c1]['Slots'][-1];a2,b2=Q['ShipOwnership'][0]['Inventory_TechOnly']['Slots'][mod],Z['ShipOwnership'][1]['Inventory_TechOnly']['Slots'][-1]
    ok('objets envoyés ailleurs, rien de perdu ni de dédoublé '+str(r)[:60],s==200 and tout(Z)==tout(Q) and {**a1,'Index':0}=={**b1,'Index':0} and {**a2,'Index':0}=={**b2,'Index':0} and len(Z[s1]['Slots'])==len(Q[s1]['Slots'])-1)
    # Frégates
    _,P,d0=ouvrir();f0=P['FleetFrigates'][0];st=[50,7,26,6,9,6,2,0,0,0,0];tr=['MINING_PRI','FUEL_TER_6','','MINING_SEC_4','SPEED_TER_2'];mod={'quoi':'fregate','i':0,'nom':'Frégate d’essai','classe':'A','stats':st,'traits':tr,'reparer':True}
    n1={'quoi':'nouvelleFregate','type':'Combat','race':'Traders','graine':'0xABCDEF','classe':'S','stats':[22,2,4,2,8,0,6,0,0,0,0],'traits':['COMBAT_PRI','COMBAT_SEC_3','COMBAT_SEC_6','SPEED_TER_5','SPEED_TER_6']}
    for nom,c in{'frégate inconnue':[{**mod,'i':99}],'statistique 51':[{**mod,'stats':[51]+st[1:]}],'dix statistiques':[{**mod,'stats':st[1:]}],'trait inconnu':[{**mod,'traits':['X']+tr[1:]}],'trait double':[{**mod,'traits':tr[:4]+['MINING_SEC_4']}],'type inconnu':[{**n1,'type':'Swarm'}],'équipage inconnu':[{**n1,'race':'X'}],'flotte pleine':[n1]*30}.items():
        av=open(F,'rb').read();s,r=ecrire(c);ok('refus '+nom+' : '+r['erreur'][:60],s==409 and open(F,'rb').read()==av)
    s,r=ecrire([mod,n1]);_,Q,d1=ouvrir();a,b=Q['FleetFrigates'][0],Q['FleetFrigates'][-1]
    ok('frégate modifiée',s==200 and a['CustomName']=='Frégate d’essai' and a['Stats']==st and a['TraitIDs']==['^'+x for x in tr] and a['InventoryClass']['InventoryClass']=='A' and {k:v for k,v in a.items() if k not in('CustomName','Stats','TraitIDs','InventoryClass')}=={k:(0 if k in('DamageTaken','RepairsMade') else v) for k,v in f0.items() if k not in('CustomName','Stats','TraitIDs','InventoryClass')})
    ok('frégate ajoutée',len(Q['FleetFrigates'])==len(P['FleetFrigates'])+1 and list(b)==list(f0) and b['FrigateClass']['FrigateClass']=='Combat' and b['ResourceSeed']==[True,'0xABCDEF'] and b['Stats']==n1['stats'] and b['TotalNumberOfExpeditions']==0 and b['CustomName']=='')
    L=sorted({'/'.join(x.split('/')[3:4]) for x in diff(d0,d1)});ok('flotte : rien d’autre n’a bougé '+str(L),L==['FleetFrigates'])
    # Monnaies et réputation
    _,P,d0=ouvrir()
    for nom,c in{'montant négatif':[{'quoi':'monnaies','unites':-1}],'montant trop grand':[{'quoi':'monnaies','nanites':4294967296}],'montant à virgule':[{'quoi':'monnaies','mercure':1.5}],'faction inconnue':[{'quoi':'reputation','valeurs':{'X':1}}],'réputation 151':[{'quoi':'reputation','valeurs':{'TRA_STANDING':151}}]}.items():
        av=open(F,'rb').read();s,r=ecrire(c);ok('refus '+nom+' : '+r['erreur'][:60],s==409 and open(F,'rb').read()==av)
    rep={'TRA_STANDING':100,'WAR_STANDING':-5,'BUI_STANDING':40,'PIRATE_STAND':150}
    s,r=ecrire([{'quoi':'monnaies','unites':4294967295,'nanites':123456,'mercure':0},{'quoi':'reputation','valeurs':rep}]);_,Q,d1=ouvrir()
    ok('monnaies',s==200 and (Q['Units'],Q['Nanites'],Q['Specials'])==(-1,123456,0))
    glob=lambda P:{x['Id'][1:]:x['Value'].get('IntValue',0) for g in P['Stats'] if g['GroupId']=='^GLOBAL_STATS' for x in g['Stats']}
    a,b=glob(P),glob(Q);ok('réputation, dont une jamais écrite',b=={**a,**rep})
    L=sorted({'/'.join(x.split('/')[3:4]) for x in diff(d0,d1)});ok('monnaies et réputation : rien d’autre n’a bougé '+str(L),set(L)<={'Units','Nanites','Specials','Stats'})
    # Réputation locale : un seul système change
    _,P,d0=ouvrir();ys=next(i for i,g in enumerate(P['Stats']) if g['GroupId']=='^SYSTEM_STATS');yg=next(i for i,g in enumerate(P['Stats']) if g['GroupId']=='^GLOBAL_STATS');loc={'TRA_STANDING':30,'EGUILD_STAND':15,'SP_POI_MISSIONS':5}
    for nom,c in{'groupe général pris pour un système':[{'quoi':'reputationSysteme','i':yg,'valeurs':loc}],'système inexistant':[{'quoi':'reputationSysteme','i':9999,'valeurs':loc}],'faction absente des systèmes':[{'quoi':'reputationSysteme','i':ys,'valeurs':{'PIRATE_STAND':5}}]}.items():
        av=open(F,'rb').read();s,r=ecrire(c);ok('refus '+nom+' : '+r['erreur'][:60],s==409 and open(F,'rb').read()==av)
    s,r=ecrire([{'quoi':'reputationSysteme','i':ys,'valeurs':loc}]);_,Q,d1=ouvrir();lu=lambda P:{x['Id'][1:]:x['Value'].get('IntValue',0) for x in P['Stats'][ys]['Stats']}
    ok('réputation locale',s==200 and lu(Q)=={**lu(P),**loc} and Q['Stats'][ys]['Address']==P['Stats'][ys]['Address'] and [g for i,g in enumerate(Q['Stats']) if i!=ys]==[g for i,g in enumerate(P['Stats']) if i!=ys])
    L=sorted({'/'.join(x.split('/')[3:4]) for x in diff(d0,d1)});ok('réputation locale : rien d’autre n’a bougé '+str(L),L==['Stats'])
    # Flotte : types, numéros, suppressions, cargo, escadron, réparations
    _,P,d0=ouvrir();NF=len(P['FleetFrigates']);G='0x1234567890ABCDEF'
    occ=lambda P,k:[i for i,x in enumerate(P[k]) if (x if k=='Multitools' else x['Resource'])['Seed'][0]]
    V,O=[i for i in occ(P,'ShipOwnership') if 'BIGGS' not in P['ShipOwnership'][i]['Resource']['Filename'].upper()],occ(P,'Multitools');v1,v2,o1,o2=V[-1],V[0],O[-1],O[0]
    for nom,c in{'type de vaisseau':[{'quoi':'vaisseau','i':v2,'modele':'X'}],'numéro':[{'quoi':'vaisseau','i':v2,'graine':'0xZZ'}],'type de cargo':[{'quoi':'cargo','modele':'X'}],'supprimer le vaisseau actuel':[{'quoi':'vaisseauActuel','i':v1},{'quoi':'supprimerVaisseau','i':v1}],'supprimer un emplacement vide':[{'quoi':'supprimerVaisseau','i':11}],'supprimer deux fois':[{'quoi':'supprimerVaisseau','i':v1}]*2,'supprimer toutes les frégates':[{'quoi':'supprimerFregate','i':i} for i in range(NF)],'pilote incomplet':[{'quoi':'pilote','i':next(i for i,x in enumerate(P['SquadronPilots']) if not x['NPCResource'].get('Filename')),'race':'Traders'}],'pilote inconnu':[{'quoi':'pilote','i':9}]}.items():
        av=open(F,'rb').read();s,r=ecrire(c);ok('refus '+nom+' : '+r['erreur'][:60],s==409 and open(F,'rb').read()==av)
    pil={'quoi':'pilote','i':1,'ouvrir':True,'race':'Warriors','type':'Royal','graineP':G,'graineV':G,'rang':'S','traits':123456789012345}
    s,r=ecrire([{'quoi':'vaisseauActuel','i':v2},{'quoi':'outilActuel','i':o2},{'quoi':'vaisseau','i':v2,'modele':'Shuttle','graine':G},{'quoi':'supprimerVaisseau','i':v1},{'quoi':'supprimerOutil','i':o1},{'quoi':'cargo','nom':'Essai','modele':'Pirate','graine':G,'race':'Traders'},
        {'quoi':'fregate','i':0,'type':'Normandy','race':'Traders','graine':G},{'quoi':'nouvelleFregate','type':'GhostShip','race':'Traders','graine':G,'classe':'S','stats':[4]*4+[0]*7,'traits':['GHOSTSHIP_%d'%i for i in range(1,6)]},{'quoi':'supprimerFregate','i':1},pil]);_,Q,d1=ouvrir();print(r if s!=200 else '')
    S=Q['ShipOwnership'];ok('vaisseau : type et numéro',S[v2]['Resource']['Filename'].endswith('SHUTTLE_PROC.SCENE.MBIN') and S[v2]['Resource']['Seed']==[True,G] and Q['CharacterCustomisationData'][v2+3]['CustomData']['DescriptorGroups']==[])
    vide=S[v1];ok('vaisseau supprimé comme un emplacement vide',vide['Resource']['Filename']=='' and vide['Resource']['Seed'][0] is False and all(vide[k]['Slots']==[] and vide[k]['ValidSlotIndices']==[] for k in('Inventory','Inventory_TechOnly','Inventory_Cargo')) and [i for i in occ(P,'ShipOwnership') if i!=v1]==occ(Q,'ShipOwnership'))
    ok('outil supprimé',[i for i in O if i!=o1]==occ(Q,'Multitools') and Q['Multitools'][o1]['Store']['Slots']==[])
    ok('cargo',Q['CurrentFreighter']['Filename'].endswith('PIRATEFREIGHTER.SCENE.MBIN') and Q['CurrentFreighter']['Seed'][1]==G and Q['CurrentFreighterNPC']['Filename'].endswith('NPCGEK.SCENE.MBIN') and all(t['Name']=='Essai' for t in Q['TeleportEndpoints'] if t['TeleporterType']=='Freighter'))
    fl=Q['FleetFrigates'];ok('frégates : type, unique, retrait',len(fl)==NF and fl[0]['FrigateClass']['FrigateClass']=='Normandy' and fl[-1]['FrigateClass']['FrigateClass']=='GhostShip' and fl[1:-1]==P['FleetFrigates'][2:])
    q=Q['SquadronPilots'][1];ok('pilote',Q['SquadronUnlockedPilotSlots'][1] and q['PilotRank']==3 and q['TraitsSeed']==123456789012345 and q['ShipResource']['Filename'].endswith('S-CLASS_PROC.SCENE.MBIN') and q['NPCResource']['Seed']==[True,G])
    L=sorted({x.split('/')[3] for x in diff(d0,d1)});ok('flotte complète : rien d’autre n’a bougé '+str(L),set(L)<={'ActiveMultioolIndex','CharacterCustomisationData','CurrentFreighter','CurrentFreighterNPC','CurrentWeapon','FleetFrigates','Multitools','PlayerFreighterName','PrimaryShip','ShipOwnership','ShipUsesLegacyColours','SquadronPilots','SquadronUnlockedPilotSlots','TeleportEndpoints','WeaponInventory'})
    s,r=ecrire([{'quoi':'pilote','i':1,'vide':True}]);ok('pilote renvoyé',s==200 and ouvrir()[1]['SquadronPilots'][1]['NPCResource']==P['SquadronPilots'][1]['NPCResource'])
    # Connaissances
    _,P,d0=ouvrir();SV=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../ui/savoirs.json')));K=lambda P,k:[x[1:] for x in P[k]]
    for nom,c in{'technologie inconnue':{'t':{'plus':['X']}},'plan inconnu':{'p':{'moins':['X']}},'mot inconnu':{'m':{'plus':['X']}},'glyphes hors limites':{'glyphes':65536}}.items():
        av=open(F,'rb').read();s,r=ecrire([{'quoi':'connaissances',**c}]);ok('refus '+nom+' : '+r['erreur'][:60],s==409 and open(F,'rb').read()==av)
    s,r=ecrire([{'quoi':'connaissances','t':{'moins':SV['t']},'p':{'moins':SV['c'][:400]},'r':{'moins':[x[0] for x in SV['r'][:50]]},'m':{'moins':list(SV['m'])[:100]},'glyphes':5}]);_,Q,d1=ouvrir()
    ok('oublier',s==200 and not set(K(Q,'KnownTech'))&set(SV['t']) and K(Q,'KnownProducts')==[x for x in K(P,'KnownProducts') if x not in SV['c'][:400]] and not set(K(Q,'KnownSpecials'))&set(SV['c'][:400]) and Q['KnownPortalRunes']==5 and len(Q['KnownWordGroups'])<=len(P['KnownWordGroups']))
    L=sorted({x.split('/')[3] for x in diff(d0,d1)});ok('connaissances : rien d’autre n’a bougé '+str(L),set(L)<={'KnownTech','KnownProducts','KnownSpecials','KnownRefinerRecipes','KnownWordGroups','KnownPortalRunes'})
    s,r=ecrire([{'quoi':'connaissances','t':{'plus':SV['t']},'p':{'plus':SV['c']+SV['f']},'r':{'plus':[x[0] for x in SV['r']]},'m':{'plus':list(SV['m'])},'glyphes':65535}]);_,Q,_=ouvrir()
    mots={g['Group'][1:]:g['Races'] for g in Q['KnownWordGroups']}
    ok('tout apprendre',s==200 and all(set(K(P,k))|set(l)==set(K(Q,k)) and len(K(Q,k))==len(set(K(Q,k))) for k,l in(('KnownTech',SV['t']),('KnownProducts',SV['c']+SV['f']),('KnownRefinerRecipes',[x[0] for x in SV['r']]))) and set(SV['s'])<=set(K(Q,'KnownSpecials')) and all(len(mots[w])==9 and mots[w][m[0]] is True for w,m in SV['m'].items()) and Q['KnownPortalRunes']==65535)
    # Bases et voyages
    _,P,d0=ouvrir();B=P['PersistentPlayerBases'];TE=P['TeleportEndpoints'];b=next(i for i,x in enumerate(B) if x['BaseType']['PersistentBaseTypes']=='HomePlanetBase');cg=next(i for i,x in enumerate(B) if x['BaseType']['PersistentBaseTypes']=='FreighterBase');st=[i for i,t in enumerate(TE) if t['TeleporterType']=='Spacestation'];tb=next(i for i,t in enumerate(TE) if t['TeleporterType']=='Base')
    for nom,c in{'base du cargo':{'quoi':'base','i':cg,'nom':'X'},'retirer une base':{'quoi':'supprimerTeleporteur','i':tb},'galaxie 256':{'quoi':'voyage','galaxie':256,'x':0,'y':0,'z':1,'systeme':1},'hors carte':{'quoi':'voyage','galaxie':0,'x':2048,'y':0,'z':1,'systeme':1}}.items():
        av=open(F,'rb').read();s,r=ecrire([c]);ok('refus '+nom+' : '+r['erreur'][:60],s==409 and open(F,'rb').read()==av)
    s,r=ecrire([{'quoi':'base','i':b,'nom':'Base d’essai'},{'quoi':'teleporteur','i':tb,'favori':True},*[{'quoi':'supprimerTeleporteur','i':i} for i in st],{'quoi':'voyage','galaxie':9,'x':-1447,'y':-9,'z':939,'systeme':103},{'quoi':'combat'}]);_,Q,d1=ouvrir()
    ok('base renommée, téléporteur compris',s==200 and Q['PersistentPlayerBases'][b]['Name']=='Base d’essai' and [t['Name'] for t in Q['TeleportEndpoints'] if t['TeleporterType']=='Base'].count('Base d’essai')==1)
    ok('destinations',len(Q['TeleportEndpoints'])==len(TE)-len(st) and not any(t['TeleporterType']=='Spacestation' for t in Q['TeleportEndpoints']) and sum(t['IsFavourite'] for t in Q['TeleportEndpoints'])==1)
    ok('voyage',Q['UniverseAddress']=={'RealityIndex':9,'GalacticAddress':{'VoxelX':-1447,'VoxelY':-9,'VoxelZ':939,'SolarSystemIndex':103,'PlanetIndex':0}})
    L=sorted({'/'.join(x.split('/')[2:4]) for x in diff(d0,d1)});ok('voyage : rien d’autre n’a bougé '+str(L),set(L)<={'PlayerStateData/'+k for k in('PersistentPlayerBases','TeleportEndpoints','UniverseAddress','TimeLastSpaceBattle','WarpsLastSpaceBattle')}|{'SpawnStateData/LastKnownPlayerState'})
    # Compagnons et colonies : seulement si la partie en a
    _,P,d0=ouvrir();la=lambda x:x['CreatureSeed'][0];pris=[i for i,x in enumerate(P['Pets']) if la(x)];oeufs=[i for i,x in enumerate(P['Eggs']) if la(x)];vide=next(x for x in P['Pets'] if not la(x))
    moi={o['UID'] for o in d0['CommonStateData']['UsedDiscoveryOwnersV2'] if o['UID']};col=[(i,x['Owner']['UID'] in moi) for i,x in enumerate(P['SettlementStatesV2']) if x['Name']]
    av=open(F,'rb').read();s,r=ecrire([{'quoi':'compagnon','liste':'Pets','i':29,'nom':'X'}]);ok('refus emplacement de compagnon vide',s==409 and open(F,'rb').read()==av)
    s,r=ecrire([{'quoi':'placesCompagnons','n':5}]);ok('places de compagnons',s==200 and sum(ouvrir()[1]['UnlockedPetSlots'])==max(5,sum(P['UnlockedPetSlots'])))
    if len(pris)>1 and oeufs:
        a,b=pris[:2]
        for nom,c in{'confiance 1,5':{'confiance':1.5},'trait -2':{'traits':[-2,None,None]},'humeur négative':{'humeurs':[-0.1,None]},'taille 9':{'taille':9}}.items():
            av=open(F,'rb').read();s,r=ecrire([{'quoi':'compagnon','liste':'Pets','i':a,**c}]);ok('refus '+nom,s==409 and open(F,'rb').read()==av)
        _,P,d0=ouvrir();s,r=ecrire([{'quoi':'compagnon','liste':'Pets','i':a,'nom':'Essai','confiance':1,'traits':[1,None,-0.5],'humeurs':[0,None],'taille':1.5,'couleur':G},{'quoi':'supprimerCompagnon','liste':'Pets','i':b},{'quoi':'compagnon','liste':'Eggs','i':oeufs[0],'eclore':True}]);_,Q,d1=ouvrir();x,y=P['Pets'][a],Q['Pets'][a]
        ok('compagnon modifié',s==200 and y=={**x,'CustomName':'Essai','Trust':1,'Traits':[1,x['Traits'][1],-0.5],'Moods':[0,x['Moods'][1]],'Scale':1.5,'ColourBaseSeed':[True,G]});ok('compagnon relâché comme un emplacement vide',Q['Pets'][b]==vide and all(m['PetIndex']!=b for m in Q['PetBattleTeam']['TeamMembers']))
        ok('œuf prêt',Q['Eggs'][oeufs[0]]['BirthTime']<=time.time()-86400)
        L=sorted({x.split('/')[3] for x in diff(d0,d1)});ok('compagnons : rien d’autre n’a bougé '+str(L),set(L)<={'Pets','Eggs','PetAccessoryCustomisation','PetBattleTeam'})
    if col:
        mien=next(i for i,m in col if m);autre=next((i for i,m in col if not m),None);x=P['SettlementStatesV2'][mien]
        for nom,c in{'bonheur 999':{'i':mien,'stats':{'1':999}},'particularité inconnue':{'i':mien,'atouts':['X']},'particularité en double':{'i':mien,'atouts':['STARTING_POS1','STARTING_POS1']},**({} if autre is None else{'colonie d’un autre':{'i':autre,'nom':'X'}})}.items():
            av=open(F,'rb').read();s,r=ecrire([{'quoi':'colonie',**c}]);ok('refus '+nom+' : '+r['erreur'][:50],s==409 and open(F,'rb').read()==av)
        _,P,d0=ouvrir();x=P['SettlementStatesV2'][mien];garde=[q[1:] for q in x['Perks']][1:]
        s,r=ecrire([{'quoi':'colonie','i':mien,'nom':'Essai','population':100,'stats':{'0':175,'3':0},'atouts':garde+['POSITIVE_EXTRA1']}]);_,Q,d1=ouvrir()
        ok('colonie',s==200 and Q['SettlementStatesV2'][mien]=={**x,'Name':'Essai','Population':100,'Stats':[175,*x['Stats'][1:3],0,*x['Stats'][4:]],'Perks':x['Perks'][1:]+['^POSITIVE_EXTRA1']})
        L=sorted({x.split('/')[3] for x in diff(d0,d1)});ok('colonies : rien d’autre n’a bougé '+str(L),L==['SettlementStatesV2'])
    # Étapes, récompenses, apparence, titre
    look={'pieces':['VYKEEN_BASE','VYKEEN_HEAD_1','TORSO_GEK','ARMOUR_VANILLA','GLOVES_ASTRO','LEGS_ASTRO','BOOTS_ASTRO','BACKPACK_VANILL','CAPE_PIRATE'],'motifs':{'TORSO_GEK':'2','BACKPACK':'BACKPACK_1'},'couleurs':{'Custom_Torso Primary':[.1,.2,.3]},'formes':{'BODYSHAPE':.5},'taille':1.1}
    for nom,c in{'compteur inconnu':{'quoi':'etapes','valeurs':{'TRA_STANDING':5}},'compteur négatif':{'quoi':'etapes','valeurs':{'ALIENS_MET':-1}},'compteur décimal':{'quoi':'etapes','valeurs':{'ALIENS_MET':1.5}},'récompense inconnue':{'quoi':'recompenses','s':['X']},
        'deux peuples':{'quoi':'apparence',**look,'pieces':look['pieces']+['GEK_BASE']},'pièce inconnue':{'quoi':'apparence',**look,'pieces':look['pieces']+['X']},'motif inconnu':{'quoi':'apparence',**look,'motifs':{'TORSO_GEK':'99'}},'couleur hors limites':{'quoi':'apparence',**look,'couleurs':{'Custom_Torso Primary':[2,0,0]}},'forme inconnue':{'quoi':'apparence',**look,'formes':{'X':1}},'titre inconnu':{'quoi':'titre','id':'X'}}.items():
        av=open(F,'rb').read();s,r=ecrire([c]);ok('refus '+nom+' : '+r['erreur'][:50],s==409 and open(F,'rb').read()==av)
    _,P,d0=ouvrir();gl=lambda X:{x['Id']:x['Value'] for g in X['Stats'] if g['GroupId']=='^GLOBAL_STATS' for x in g['Stats']}
    s,r=ecrire([{'quoi':'etapes','valeurs':{'ALIENS_MET':81,'DIST_WALKED':100001}},{'quoi':'recompenses','s':['EXPD_TITLE23','EXPD_POSTER12A'],'t':['TWITCH_129'],'q':[],'a':[]},{'quoi':'apparence',**look},{'quoi':'titre','id':'T_DEATH10'}]);_,Q,d1=ouvrir();g=gl(Q)
    ok('compteurs, chacun dans son format',s==200 and g['^ALIENS_MET']=={'IntValue':81} and g['^DIST_WALKED']=={'FloatValue':100001} and {k:v for k,v in g.items() if k not in('^ALIENS_MET','^DIST_WALKED')}=={k:v for k,v in gl(P).items() if k not in('^ALIENS_MET','^DIST_WALKED')})
    ok('récompenses',{'^EXPD_TITLE23','^EXPD_POSTER12A'}<=set(Q['RedeemedSeasonRewards']) and '^TWITCH_129' in Q['RedeemedTwitchRewards'] and {'^EXPD_TITLE23','^EXPD_POSTER12A','^EXPD_CAPE06'}<=set(Q['KnownSpecials']) and '^EXPD_POSTER12A' in Q['KnownProducts'] and all(len(Q[k])==len(set(Q[k])) for k in('RedeemedSeasonRewards','RedeemedTwitchRewards')))
    a,b=P['CharacterCustomisationData'][0]['CustomData'],Q['CharacterCustomisationData'][0]['CustomData'];col=lambda X:{(c['Palette']['Palette'],c['Palette']['ColourAlt']):c['Colour'] for c in X['Colours']};os_=lambda X:{x['BoneName']:x['Scale'] for x in X['BoneScales']}
    ok('apparence',b['DescriptorGroups']==['^'+x for x in look['pieces']] and [(x['TextureOptionGroupName'],x['TextureOptionName']) for x in b['TextureOptions']]==[('^TORSO_GEK','^2'),('^BACKPACK','^BACKPACK_1')] and col(b)=={**col(a),('Custom_Torso','Primary'):[.1,.2,.3,1]} and os_(b)=={**os_(a),'^BODYSHAPE':.5} and b['Scale']==1.1 and set(b)==set(a) and Q['BannerTitleId']=='^T_DEATH10')
    L=sorted({x.split('/')[3] for x in diff(d0,d1)});ok('étapes, récompenses, apparence : rien d’autre n’a bougé '+str(L),set(L)<={'Stats','RedeemedSeasonRewards','RedeemedTwitchRewards','KnownSpecials','KnownProducts','CharacterCustomisationData','BannerTitleId'} and P['CharacterCustomisationData'][1:]==Q['CharacterCustomisationData'][1:])
    # Missions : une étape d'attente se passe, tout le reste est refusé
    MI=json.load(open(R+'/ui/missions.json'));_,P,d0=ouvrir()
    def saut(id,p):
        k=p-MI['m'][id][2]
        for n_,o,v in MI['m'][id][3] if k>=0 else []:
            if k<n_:return v
            k-=n_
        return 0
    enc=[(i,m['Mission'][1:],m['Progress']) for i,m in enumerate(P['MissionProgress']) if m['Progress']>=0 and m['Mission'][1:] in MI['m']]
    i,id_,p0=next(x for x in enc if saut(*x[1:]));j,idv,pv=next(x for x in enc if not saut(*x[1:]));b=p0+saut(id_,p0);bon={'quoi':'mission','i':i,'id':id_,'de':p0,'a':b}
    for nom,c in{'étape verrouillée':{**bon,'i':j,'id':idv,'de':pv,'a':pv+1},'retour en arrière':{**bon,'a':p0-1},'saut trop long':{**bon,'a':b+50},'mauvais rang':{**bon,'i':j},'mission avancée':{**bon,'de':p0-1}}.items():
        av=open(F,'rb').read();s,r=ecrire([c]);ok('refus '+nom+' : '+r['erreur'][:50],s==409 and open(F,'rb').read()==av)
    s,r=ecrire([bon]);_,Q,d1=ouvrir();q=Q['MissionProgress'][i];ok(f'mission {id_} : étape {p0} → {b}',s==200 and q['Progress']==b and q['Data']==0)
    L=diff(d0,d1);ok('mission : rien d’autre n’a bougé '+str(len(L)),all(x.startswith(f'/BaseContext/PlayerStateData/MissionProgress/{i}/') for x in L))
    ok('aucun fichier oublié',sorted(os.listdir(D))==['mf_save5.hg','save5.hg'])
finally:p.kill();shutil.rmtree(T)
print('échecs',n);sys.exit(n>0)
