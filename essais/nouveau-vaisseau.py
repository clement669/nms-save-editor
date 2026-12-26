"""Vaisseaux ajoutés à la collection, vus dans le fichier : python -I essais/nouveau-vaisseau.py <dossier contenant save5.hg et mf_save5.hg, avec trois places de vaisseau libres>"""
import sys,os,json,shutil,subprocess,tempfile,urllib.request,urllib.error
src=sys.argv[1];T=tempfile.mkdtemp();D=T+'/st_1';shutil.copytree(src,D);KEY='k'*20;F=D+'/save5.hg'
for f in os.listdir(D):os.chmod(D+'/'+f,0o644)
p=subprocess.Popen([os.environ['APPLI'],'--dossier',D,'--copies',T+'/copies','--cle',KEY,'--sans-fenetre','--rester'],stdout=subprocess.PIPE,text=True)
U=p.stdout.readline().strip().split('/#')[0];n=0
def req(path,data=None):
    r=urllib.request.Request(U+path,None if data is None else json.dumps(data).encode(),{'X-Cle':KEY})
    try:
        with urllib.request.urlopen(r) as x:return x.status,x.read()
    except urllib.error.HTTPError as e:return e.code,e.read()
def ok(nom,v,x=''):
    global n;n+=not v;print('ok ' if v else 'KO ',nom,'' if v else x)
def ouvrir():
    d=json.loads(req('/api/partie/'+I)[1].decode('utf8','replace'));return d['empreinte'],d['donnees']['BaseContext']['PlayerStateData']
def ecrire(ch):
    s,r=req('/api/partie/'+I,{'empreinte':ouvrir()[0],'changements':ch});return s,json.loads(r)
try:
    I=json.loads(req('/api/parties')[1])['parties'][0]['id'];_,P=ouvrir()
    libres=[i for i,s in enumerate(P['ShipOwnership']) if not s['Resource']['Seed'][0]];a,b,c=libres[:3];pris=next(i for i in range(12) if i not in libres)
    st={'SHIP_DAMAGE':75,'SHIP_SHIELD':38,'SHIP_HYPERDRIVE':95,'SHIP_AGILE':15}
    V=lambda i,m,**k:{'quoi':'nouveauVaisseau','i':i,'modele':m,'graine':'0xABC','classe':'S','stats':st,**k}
    for nom,x in{'place prise':V(pris,'Alien'),'place inconnue':V(12,'Alien'),'type inconnu':V(a,'X'),'corvette':V(a,'BIGGS'),'numéro':V(a,'Alien',graine='0xZZ'),'classe':V(a,'Alien',classe='Z'),'statistique hors limites':V(a,'Alien',stats={'SHIP_DAMAGE':1e9}),'pièces sur un exotique':V(a,'Royal',pieces=['FIGHT_COCKD','FIGHT_ENGIB','FIGHT_WINGI_FI']),"pièces d'un autre type":V(a,'Sail',pieces=['FIGHT_COCKD','FIGHT_ENGIB','FIGHT_WINGI_FI'])}.items():
        av=open(F,'rb').read();s,r=ecrire([x]);ok('refus '+nom,s==409 and open(F,'rb').read()==av,r)
    tech=lambda i,ids:{'quoi':'inventaire','ou':f'ShipOwnership.{i}.Inventory_TechOnly','ouvertes':[[x,y] for y in range(6) for x in range(10)],'surcharges':[],'objets':[{'id':t,'en':[k,0]} for k,t in enumerate(ids)]}
    s,r=ecrire([V(a,'Alien',nom='Essai'),tech(a,['SHIPJUMP_ALIEN','LAUNCHER_ALIEN']),V(b,'Spectre'),V(c,'Fighter',pieces=['FIGHT_COCKD','FIGHT_ENGIB','FIGHT_WINGI_FI'])]);ok('trois vaisseaux écrits',s==200,r)
    _,Q=ouvrir();S=Q['ShipOwnership'];base='MODELS/COMMON/SPACECRAFT/'
    ok('modèles',[S[i]['Resource']['Filename'] for i in(a,b,c)]==[base+x+'.SCENE.MBIN' for x in('S-CLASS/BIOPARTS/BIOSHIP_PROC','S-CLASS/BIOPARTS/BIOFIGHTER','FIGHTERS/FIGHTER_PROC')])
    ok('numéro et nom',S[a]['Resource']['Seed']==[True,'0xABC'] and S[a]['Name']=='Essai')
    stats=lambda i,k:{x['BaseStatID']:x['Value'] for x in S[i][k]['BaseStatValues']}
    ok('marque des vaisseaux vivants',all(stats(i,k).get('^ALIEN_SHIP')==1 for i in(a,b) for k in('Inventory','Inventory_TechOnly')) and '^ALIEN_SHIP' not in stats(c,'Inventory'),stats(a,'Inventory'))
    ok('statistiques et classe',all(stats(i,k)['^SHIP_DAMAGE']==75 and S[i][k]['Class']['InventoryClass']=='S' for i in(a,b,c) for k in('Inventory','Inventory_TechOnly')))
    ok('cases',all([len(S[i][k]['ValidSlotIndices']) for k in('Inventory','Inventory_TechOnly','Inventory_Cargo')]==[120,60,0] for i in(a,b,c)))
    ok('technologies',[x['Id'] for x in S[a]['Inventory_TechOnly']['Slots']]==['^SHIPJUMP_ALIEN','^LAUNCHER_ALIEN'])
    groupes=lambda i:Q['CharacterCustomisationData'][i+3 if i<6 else i+11]['CustomData']['DescriptorGroups']
    ok('pièces du chasseur seulement',groupes(c)==['^FIGHT_COCKD','^FIGHT_ENGIB','^FIGHT_WINGI_FI'] and not groupes(a) and not groupes(b))
    ok('couleurs actuelles du jeu',not any(Q['ShipUsesLegacyColours'][i] for i in(a,b,c)))
    ok('les autres vaisseaux n’ont pas bougé',all(S[i]==P['ShipOwnership'][i] for i in range(12) if i not in(a,b,c)) and {k for k in P if P[k]!=Q[k]}<={'ShipOwnership','CharacterCustomisationData','ShipUsesLegacyColours'},{k for k in P if P[k]!=Q[k]})
    s,r=ecrire([{'quoi':'supprimerVaisseau','i':a},{'quoi':'supprimerVaisseau','i':b}]);ok('suppression',s==200 and not ouvrir()[1]['ShipOwnership'][a]['Resource']['Seed'][0],r)
    s,r=ecrire([{'quoi':'nouvelleCorvette','i':a,'classe':'S','stats':{'SHIP_DAMAGE':12.69,'SHIP_SHIELD':19.03,'SHIP_HYPERDRIVE':5.54,'SHIP_AGILE':10.24}}]);z=ouvrir()[1]['ShipOwnership'][a]
    ok('une corvette se crée toujours',s==200 and z['Resource']['Filename'].endswith('BIGGS.SCENE.MBIN') and z['Inventory_Cargo']['Width']==8 and len(z['Inventory']['BaseStatValues'])==4,r)
finally:p.kill();shutil.rmtree(T)
print('échecs',n);sys.exit(n>0)
