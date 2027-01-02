// Las cuentas de TikTok con las que arranca /videos-de-tiktok-uruguay.
//
// El 1/1/2027 se probaron 814 cuentas salidas de 286 búsquedas: 546 existen, y de las que nombran a Uruguay se juzgaron
// 1.733 clips con la misma pregunta del job (judge.ts). Acá está cada una con al menos un clip aceptado, menos cuatro
// personales de pocos seguidores. Las demás las suman solas las búsquedas y las menciones (accounts.ts), así que una
// cuenta nueva no hace falta cargarla acá. Sacar una de esta lista no la borra de la base.
export const TIKTOK_UY_SEEDS: readonly string[] = `
.mikatecuenta 90.1fmideal _amy_silva abeleduardo.uy abogadapauladieppa abogadocristianpintos academiateslauy
alejandroguerrerouy alexis_martinovic anapmaciell andredocampo arael_espinosa argentinosenuruguay
as.estamos.notici atlanticosolution awenotv bel.urruti billete_oriental brycharamello buquebusoficial
cami_nihon canal5uruguay canaldocemelo cawen_09 christian.oportunidades cosasdelpaisito cuatrodecadastv
daniel.maldonado176 demetritravels electricoseba elpaisuy eltecladitodepablito enjoylife8911 facuumen
finanzasgaston fiorelapintos__ florenciasouza frankelmakina fraude.uy frezelmi gabizuvi gestionline_oficial
guambia.uruguay guruguay1 ideas_al_paso isavermal itsmijin juampa.demarco kabio66 kiarazardi ladiaria
lasrutasdelparedon lavidadenahouy leandrososa_uy lisbelbecquer manuvenus mariaferviera
mariagabrielagonzalezch1 mateoexperience mauricioplastina medicen_cabezon mielectro.uy montevideo.portal
movilidadelectrica.uy mspuruguay neuronafinancierauy nicolascars25 nicosilg observadoruy om.academia
pablomachadoalvez pablorodriguezcasabianca pesca_en_uruguay portada.punta pri.vitt queestudiar.uy r.m_talent
radiocarve re_comiendo_ recorriendote ricardo_correaaok ronnydosreis s.o.s.laboraluruguay salvadorenaenelsur
sclarens solrrpp somosuruguay_ soypame_ stellaelixir streamateuy tarjetasenuruguay telenocheuy tips_uruguayos
topic.media trabajo_en_casa_uy turistaenuruguay uruguayosinfronteras viajeropocofrecuente vivernouruguai
viviendoa360 voltiauy willyafrolatino yorugua_cocina
`.trim().split(/\s+/);
