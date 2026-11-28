/**
 * Urheber- und Lizenzangaben der Wikimedia-Commons-Templatebilder, Schlüssel = Dateiname
 * (wie in der Upload-URL, URL-dekodiert).
 *
 * GENERIERT durch `node scripts/fetch-photo-credits.js` (Commons-API, `extmetadata`).
 * Nicht von Hand raten – fehlt ein Eintrag, zeigt die App nur „Wikimedia Commons" plus Link
 * auf die Dateiseite, auf der Urheber und Lizenz vollständig stehen.
 */
export interface PhotoCreditData {
  author: string
  license: string
}

export const PHOTO_CREDITS: Record<string, PhotoCreditData> = {
  'Alocasia_augustiana_ies.jpg': { author: 'Frank Vincentz', license: 'CC BY-SA 3.0' },
  'Aloe_vera_flower_inset.png': { author: 'MidgleyDJ (Collage aus Commons-Fotos)', license: 'CC BY-SA 3.0' },
  'Anthurium_andraeanum.jpg': { author: 'Das Mousumi', license: 'CC BY-SA 4.0' },
  'Chlorophytum_comosum_01.jpg': { author: 'Digigalos', license: 'CC BY-SA 3.0' },
  'Crassula_ovata_700.jpg': { author: 'sannse', license: 'CC BY-SA 3.0' },
  'Dieffenbachia_bauseii_a1.jpg': { author: 'Jerzy Opioła', license: 'CC BY 2.5' },
  'Echeveria_elegans.jpg': { author: 'Wouter Hagens', license: 'Public domain' },
  'Echinopsis_spachiana.jpg': { author: 'z2amiller', license: 'CC BY-SA 2.0' },
  'Epipremnum_aureum_31082012.jpg': { author: 'Joydeep', license: 'CC BY-SA 3.0' },
  'Ficus_elastica_2.jpg': { author: 'Nativeplants garden', license: 'CC BY-SA 4.0' },
  'Gardenology.org-IMG_1398_rbgs10dec.jpg': { author: 'Raffi Kojian', license: 'CC BY-SA 3.0' },
  'Guzmania_lingulata.jpg': { author: 'Jörg Fuhrmann (Intermerker)', license: 'CC BY-SA 4.0' },
  'LAVANDULA_ANGUSTIFOLIA_-_BÒFIA_-_IB-409_(Espígol).JPG': { author: 'Isidre blanc', license: 'CC BY-SA 4.0' },
  'Mentha_×_piperita–IMG_6075.jpg': { author: 'Kızıl', license: 'CC BY-SA 4.0' },
  'Monstera_deliciosa3.jpg': { author: 'Raul654', license: 'CC BY-SA 3.0' },
  'Nephrolepis_exaltata_indoor0705c.jpg': { author: 'BotBln, bearbeitet von Jaknouse', license: 'CC BY-SA 3.0' },
  'Ocimum_basilicum.jpg': { author: 'Mikemoral♪♫', license: 'CC BY-SA 3.0' },
  'Paprikapflanze.jpg': { author: 'Sansculotte', license: 'CC BY-SA 2.5' },
  'Phalaenopsis_amabilis1.jpg': { author: 'Sofi Solihah', license: 'CC BY-SA 4.0' },
  'Philodendron_scandens_subsp_oxycardium1.jpg': { author: 'KENPEI', license: 'CC BY-SA 3.0' },
  'Rosmarinus_officinalis_2.jpg': { author: 'Stickpen', license: 'Public domain' },
  'Sansevieria_trifasciata1.jpg': { author: 'KENPEI', license: 'CC BY-SA 3.0' },
  'Senecio_rowleyanus.jpg': { author: 'Alberto Salguero', license: 'CC BY-SA 3.0' },
  'Sparrmannia_Africana_-_Tiliaceae_-_(kamerlinde)_Nationale_Plantentuin_Meise_10-01-2010_14-03-47.JPG': {
    author: 'Paul Hermans',
    license: 'CC BY-SA 3.0',
  },
  'Spathiphyllum_cochlearispathum_RTBG.jpg': {
    author: 'JJ Harrison (https://www.jjharrison.com.au/)',
    license: 'CC BY-SA 3.0',
  },
  'Starr_061231-3049_Dracaena_marginata.jpg': { author: 'Forest & Kim Starr', license: 'CC BY 3.0' },
  'Strelitzia_reginae_DSC_0013.JPG': { author: 'Martina Nolte', license: 'CC BY-SA 3.0 de' },
  'THYMUS_VULGARIS_-_AGUDA_-_IB-910_(Timó).JPG': { author: 'Isidre blanc', license: 'CC BY-SA 4.0' },
  'Yucca_gigantea_-_Jardín_Botánico_Canario_Viera_y_Clavijo_-_Gran_Canaria.jpg': {
    author: 'H. Zell',
    license: 'CC BY-SA 3.0',
  },
  'Zamioculcas_zamiifolia.jpg': { author: 'Bereader', license: 'CC BY-SA 4.0' },
}
