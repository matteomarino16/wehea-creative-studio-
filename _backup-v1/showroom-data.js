// Catalogo dello showroom 3D.
//
// Ogni "look" viene appeso a una gruccia sulla barra.
// - img:   immagine PNG con sfondo trasparente
// - box:   [x0, y0, x1, y1] in pixel = rettangolo della figura nella PNG
//          (lo showroom taglia via la testa all'altezza delle spalle, così il capo
//          sembra appeso alla gruccia)
// - hanger: (opzionale) foto del capo GIÀ su gruccia, PNG trasparente.
//          Se c'è, viene usata intera al posto del ritaglio dalla foto con modella.
//          Mettila in /hangers/ e scrivi es. hanger: 'hangers/mod1.png'.
//          Con hanger, hookY = altezza (0-1 dall'alto) del punto dove il gancio tocca il capo.
// - pieces: i capi del look, ognuno ordinabile via WhatsApp.

export const WHATSAPP_NUMBER = '393345790864'

export const COLLECTIONS = [
  {
    id: 'street-tailoring',
    label: 'Street Tailoring',
    title: 'Collection 01 / FW 25-26 Street Tailoring',
    type: 'rail',
    items: [
      { id: 'look-01', img: 'mod1.png', box: [374, 410, 696, 1488], pieces: [
        { name: 'Zipped dress jacket', desc: '100% cotton gabardine, 100% cotton lining', price: '€110,00' },
      ] },
      { id: 'look-02', img: 'mod2.png', box: [308, 326, 742, 1516], pieces: [
        { name: 'Cropped Bomber Jacket', desc: '100% cotton gabardine, 100% cotton lining', price: '€170,00' },
        { name: 'Layered white shirt', desc: '100% cotton', price: '€70,00' },
        { name: 'Musk hand washed bootcut pants', desc: '100% cotton gabardine', price: '€150,00' },
      ] },
      { id: 'look-03', img: 'mod3.png', box: [336, 416, 768, 1526], pieces: [
        { name: 'Waxed checkered baggy pants', desc: '100% Vitale Barberis wool', price: '€180,00' },
        { name: 'Handwashed denim miniskirt', desc: '100% cotton 12oz', price: '€70,00' },
        { name: 'Checkered hoodie', desc: "100% cotton 'punto Roma', 100% cotton lining", price: '€120,00' },
      ] },
      { id: 'look-04', img: 'mod4.png', box: [324, 292, 734, 1538], pieces: [
        { name: 'Handwashed “cow” bootcut pants', desc: '100% gabardine', price: '€160,00' },
        { name: 'Workwear jacket', desc: '100% gabardine cotton, 100% wool', price: '€140,00' },
      ] },
      { id: 'look-05', img: 'mod5.png', box: [308, 314, 748, 1516], pieces: [
        { name: 'Pink punk Wehea Shirt', desc: "100% cotton 'filo di Scozia'", price: '€70,00' },
        { name: 'Checkered baggy suit', desc: '100% wool: double breasted bomber jacket', price: '€180,00' },
        { name: 'Baggy checkered pants', desc: '', price: '€130,00' },
      ] },
      { id: 'look-06', img: 'mod6.png', box: [278, 368, 750, 1576], pieces: [
        { name: 'Cropped Bushido bomber jacket', desc: '100% gabardine, 100% cotton pattern lining', price: '€170,00' },
        { name: 'Camel baggy shorts', desc: '100% gabardine cotton', price: '€90,00' },
      ] },
      { id: 'look-07', img: 'mod7.png', box: [286, 278, 740, 1538], pieces: [
        { name: 'Oversized coat', desc: '100% wool. Organic fur.', price: '€210,00' },
        { name: 'Cropped double hood hoodie', desc: '100% cotton gabardine, 100% cotton lining', price: '€140,00' },
        { name: 'Handwashed “cow” bootcut pants', desc: '100% gabardine', price: '€150,00' },
      ] },
      { id: 'look-08', img: 'mod8.png', box: [368, 344, 692, 1538], pieces: [
        { name: 'Pure white cropped vest', desc: '100% cotton', price: '€130,00' },
        { name: 'Fitted Handwashed tee', desc: "100% cotton 'filo di Scozia'", price: '€80,00' },
        { name: 'Pink Handwashed baggy pants', desc: '100% wool', price: '€150,00' },
      ] },
    ],
  },
  {
    id: 'bolla',
    label: 'Wehea c/o Bolla',
    title: 'Collection 02 / Wehea c/o Bolla',
    type: 'wall', // le cuffie sono ritratti: vanno in light-box a parete, non su gruccia
    items: [
      { id: 'beanie-1', img: 'cuffia1.png', box: [6, 436, 1228, 1598], pieces: [
        { name: 'All-saints Wehea c/o Bolla beanie I', desc: '', price: '€20,00' },
      ] },
      { id: 'beanie-2', img: 'cuffia2.png', box: [62, 492, 1278, 1598], pieces: [
        { name: 'All-saints Wehea c/o Bolla beanie II', desc: '', price: '€20,00' },
      ] },
      { id: 'beanie-3', img: 'cuffia3.png', box: [0, 254, 1278, 1598], pieces: [
        { name: 'All-saints Wehea c/o Bolla beanie III', desc: '', price: '€20,00' },
      ] },
    ],
  },
]
