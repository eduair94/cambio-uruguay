import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { PricePredictionModel } from "../../classes/models/PricePrediction";
import { MoveExplanationModel } from "../../classes/models/MoveExplanation";
import { ChairTierSnapshotModel } from "../../classes/models/ChairTierSnapshot";
import { ChairCatalogProductModel } from "../../classes/models/ChairCatalogProduct";
import { ChairCatalogMetaModel } from "../../classes/models/ChairCatalogMeta";
import { SiteAnalyticsSnapshotModel } from "../../classes/models/SiteAnalyticsSnapshot";
import { RedditBotStatsModel } from "../../classes/models/RedditBotStats";
import { RentalListingModel } from "../../classes/models/RentalListing";
import { RentalMetaModel } from "../../classes/models/RentalMeta";
import { PropertyOpportunitySnapshotModel } from "../../classes/models/PropertyOpportunitySnapshot";
import { SearchConsoleSnapshotModel } from "../../classes/models/SearchConsoleSnapshot";
import { SiteRevenueSnapshotModel } from "../../classes/models/SiteRevenueSnapshot";
import { SitePageRankingModel } from "../../classes/models/SitePageRanking";
import { UsageInsightSnapshotModel } from "../../classes/models/UsageInsightSnapshot";
import { SiteTopPagesModel } from "../../classes/models/SiteTopPages";
import { SiteTrafficSourcesModel } from "../../classes/models/SiteTrafficSources";
import { SearchDemandQueueModel } from "../../classes/models/SearchDemandQueue";
import { RevenuePlanSnapshotModel } from "../../classes/models/RevenuePlanSnapshot";
import { EquiparItemModel } from "../../classes/models/EquiparItem";
import { EquiparMetaModel } from "../../classes/models/EquiparMeta";
import { DataPageModel } from "../../classes/models/DataPage";
import { EquiparListingModel } from "../../classes/models/EquiparListing";
import { MovilidadItemModel } from "../../classes/models/MovilidadItem";
import { MovilidadMetaModel } from "../../classes/models/MovilidadMeta";
import { MovilidadListingModel } from "../../classes/models/MovilidadListing";
import { MovilidadSpecSnapshotModel } from "../../classes/models/MovilidadSpecSnapshot";
import { EquiparSpecSnapshotModel } from "../../classes/models/EquiparSpecSnapshot";
import { MovilidadModelModel } from "../../classes/models/MovilidadModel";
import { IncubatedProjectModel } from "../../classes/models/IncubatedProject";
import { IncubatedProjectMetaModel } from "../../classes/models/IncubatedProjectMeta";
import { ProductosVidaItemModel } from "../../classes/models/ProductosVidaItem";
import { ProductosVidaMetaModel } from "../../classes/models/ProductosVidaMeta";
import { ProductosVidaListingModel } from "../../classes/models/ProductosVidaListing";
import { CharruaTextModel } from "../../classes/models/CharruaText";
import { CharruaSnapshotModel } from "../../classes/models/CharruaSnapshot";
import { CarCatalogMetaModel } from "../../classes/models/CarCatalogMeta";
import { CarMarketSnapshotModel } from "../../classes/models/CarMarketSnapshot";
import { CarOpportunitySnapshotModel } from "../../classes/models/CarOpportunitySnapshot";
import { StoreProfileModel } from "../../classes/models/StoreProfile";
import { PriceEventSnapshotModel } from "../../classes/models/PriceEventSnapshot";
import { PhoneModelModel } from "../../classes/models/PhoneModel";
import { PhoneMetaModel } from "../../classes/models/PhoneMeta";
import { PriceChangeSnapshotModel } from "../../classes/models/PriceChangeSnapshot";
import { SeoIndexAllowlistModel } from "../../classes/models/SeoIndexAllowlist";
import { TransportSnapshotModel } from "../../classes/models/TransportSnapshot";
import { ComputerCatalogModel } from "../../classes/models/ComputerCatalog";
import { ComputerComparableModel } from "../../classes/models/ComputerComparable";
import { ComputerMetaModel } from "../../classes/models/ComputerMeta";
import { PcGameModel } from "../../classes/models/PcGame";
import { ComputerPartModel } from "../../classes/models/ComputerPart";
import { ComputerPartOfferModel } from "../../classes/models/ComputerPartOffer";
import { ContenedorListingModel } from "../../classes/models/ContenedorListing";
import { ContenedorMetaModel } from "../../classes/models/ContenedorMeta";
import { CortacespedListingModel } from "../../classes/models/CortacespedListing";
import { CarQuestionModel } from "../../classes/models/CarQuestion";
import { CarPartListingModel } from "../../classes/models/CarPartListing";
import { CarPartMetaModel } from "../../classes/models/CarPartMeta";
import { CortacespedMetaModel } from "../../classes/models/CortacespedMeta";
import { SolarListingModel } from "../../classes/models/SolarListing";
import { SolarMetaModel } from "../../classes/models/SolarMeta";
import { TecnologiaListingModel } from "../../classes/models/TecnologiaListing";
import { TecnologiaMetaModel } from "../../classes/models/TecnologiaMeta";
import { MotoCatalogModel } from "../../classes/models/MotoCatalog";
import { MotoCatalogMetaModel } from "../../classes/models/MotoCatalogMeta";
import { MotoMarketSnapshotModel } from "../../classes/models/MotoMarketSnapshot";
import { CompetitorMonitorModel } from "../../classes/models/CompetitorMonitor";
import { CompetitorMonitorStateModel } from "../../classes/models/CompetitorMonitorState";
import { UsefulAppsSnapshotModel } from "../../classes/models/UsefulAppsSnapshot";
import { ArmadorSnapshotModel } from "../../classes/models/ArmadorSnapshot";
import { LrmSnapshotModel } from "../../classes/models/LrmSnapshot";
import { IneRentSnapshotModel } from "../../classes/models/IneRentSnapshot";
import { RedditOpportunityModel } from "../../classes/models/RedditOpportunity";
import { RedditOpportunityMetaModel } from "../../classes/models/RedditOpportunityMeta";
import { EmprendimientoListingModel } from "../../classes/models/EmprendimientoListing";
import { EmprendimientoMetaModel } from "../../classes/models/EmprendimientoMeta";
import { EmprendimientoSuggestionModel } from "../../classes/models/EmprendimientoSuggestion";
import { EmprendimientoOptOutModel } from "../../classes/models/EmprendimientoOptOut";
import { AppUyModel } from "../../classes/models/AppUy";
import { AppUyShotModel } from "../../classes/models/AppUyShot";
import { TiktokAccountModel } from "../../classes/models/TiktokAccount";
import { TiktokClipModel } from "../../classes/models/TiktokClip";
import { VideoPageModel } from "../../classes/models/VideoPage";
import { VideoTranscriptModel } from "../../classes/models/VideoTranscript";
import { VideoWeeklyModel } from "../../classes/models/VideoWeekly";
import { TiktokDemandVideoModel } from "../../classes/models/TiktokDemandVideo";
import { TiktokDemandQueueModel } from "../../classes/models/TiktokDemandQueue";
import { TiktokDemandMetaModel } from "../../classes/models/TiktokDemandMeta";
import { ScenarioForecastModel } from "../../classes/models/ScenarioForecast";
import { ScenarioEvaluationModel } from "../../classes/models/ScenarioEvaluation";
import { ScenarioMetaModel } from "../../classes/models/ScenarioMeta";

const appModel = (name: string): string =>
  fs.readFileSync(path.join(__dirname, "..", "..", "app", "server", "models", `${name}.ts`), "utf8");

/** Top-level field names declared in the app's `new Schema<...>({ ... })` block. */
function appFields(src: string): string[] {
  const body = /new Schema(?:<[^>]+>)?\(\s*\{([\s\S]*?)\n  \},/.exec(src)?.[1] ?? "";
  return [...body.matchAll(/^\s{4}(\w+):/gm)].map((m) => m[1]!);
}

describe("app-Mongo schema parity", () => {
  it("DataPage declares exactly the app's top-level fields", () => {
    expect(Object.keys(DataPageModel.schema.obj).sort()).toEqual(appFields(appModel("DataPage")).sort());
    expect(DataPageModel.collection.name).toBe("datapages");
    expect(appModel("DataPage")).toContain("'datapages'");
    expect(appModel("DataPage")).toContain("'datapagefamilies'");
  });

  it("CarQuestion declares exactly the app's top-level fields", () => {
    expect(Object.keys(CarQuestionModel.schema.obj).sort()).toEqual(appFields(appModel("CarQuestion")).sort());
    expect(CarQuestionModel.collection.name).toBe("carquestions");
    expect(appModel("CarQuestion")).toContain("'carquestions'");
  });

  // /emprendimientos-de-instagram-uruguay: el job escribe fichas y meta y lee sugerencias y bajas
  // que escribe el app. Un campo declarado de un solo lado se pierde en silencio.
  it("EmprendimientoListing declares exactly the app's top-level fields", () => {
    expect(Object.keys(EmprendimientoListingModel.schema.obj).sort()).toEqual(appFields(appModel("EmprendimientoListing")).sort());
    expect(EmprendimientoListingModel.collection.name).toBe("emprendimientolistings");
    expect(appModel("EmprendimientoListing")).toContain("'emprendimientolistings'");
  });

  it("EmprendimientoMeta declares exactly the app's top-level fields", () => {
    expect(Object.keys(EmprendimientoMetaModel.schema.obj).sort()).toEqual(appFields(appModel("EmprendimientoMeta")).sort());
    expect(EmprendimientoMetaModel.collection.name).toBe("emprendimientometas");
    expect(appModel("EmprendimientoMeta")).toContain("'emprendimientometas'");
  });

  it("EmprendimientoSuggestion declares exactly the app's top-level fields", () => {
    expect(Object.keys(EmprendimientoSuggestionModel.schema.obj).sort()).toEqual(appFields(appModel("EmprendimientoSuggestion")).sort());
    expect(EmprendimientoSuggestionModel.collection.name).toBe("emprendimientosuggestions");
    expect(appModel("EmprendimientoSuggestion")).toContain("'emprendimientosuggestions'");
  });

  it("EmprendimientoOptOut declares exactly the app's top-level fields", () => {
    expect(Object.keys(EmprendimientoOptOutModel.schema.obj).sort()).toEqual(appFields(appModel("EmprendimientoOptOut")).sort());
    expect(EmprendimientoOptOutModel.collection.name).toBe("emprendimientooptouts");
    expect(appModel("EmprendimientoOptOut")).toContain("'emprendimientooptouts'");
  });

  it("CompetitorMonitor declares exactly the app's top-level fields", () => {
    // La configuración del monitor la escribe el app y la lee el job: un campo que el job no declare
    // no se lee nunca, y el monitor ignora en silencio lo que la persona eligió.
    expect(Object.keys(CompetitorMonitorModel.schema.obj).sort()).toEqual(appFields(appModel("CompetitorMonitor")).sort());
    expect(CompetitorMonitorModel.collection.name).toBe("competitormonitors");
  });

  it("CompetitorMonitorState declares exactly the app's top-level fields", () => {
    expect(Object.keys(CompetitorMonitorStateModel.schema.obj).sort()).toEqual(
      appFields(appModel("CompetitorMonitorState")).sort()
    );
    expect(CompetitorMonitorStateModel.collection.name).toBe("competitormonitorstates");
  });

  // These two collections are an ARCHIVE. A field the backend forgets is a field the app stops
  // seeing on every row written from today on — and there is no way to recompute it later.
  it("PriceChangeSnapshot declares exactly the app's top-level fields", () => {
    // La foto de /cambios-de-precio-uruguay. Un campo que el backend escriba y el app no declare se
    // guarda igual pero no llega nunca a la pantalla, y la página queda diciendo menos de lo que sabe.
    expect(Object.keys(PriceChangeSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("PriceChangeSnapshot")).sort()
    );
    expect(PriceChangeSnapshotModel.collection.name).toBe("pricechangesnapshots");
  });

  it("PricePrediction declares exactly the app's top-level fields", () => {
    expect(Object.keys(PricePredictionModel.schema.obj).sort()).toEqual(appFields(appModel("PricePrediction")).sort());
  });

  it("MoveExplanation declares exactly the app's top-level fields", () => {
    expect(Object.keys(MoveExplanationModel.schema.obj).sort()).toEqual(appFields(appModel("MoveExplanation")).sort());
  });

  it("ChairTierSnapshot declares exactly the app's top-level fields", () => {
    expect(Object.keys(ChairTierSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("ChairTierSnapshot")).sort()
    );
  });

  it("ChairCatalogProduct declares exactly the app's top-level fields", () => {
    expect(Object.keys(ChairCatalogProductModel.schema.obj).sort()).toEqual(
      appFields(appModel("ChairCatalogProduct")).sort()
    );
  });

  it("ChairCatalogMeta declares exactly the app's top-level fields", () => {
    expect(Object.keys(ChairCatalogMetaModel.schema.obj).sort()).toEqual(
      appFields(appModel("ChairCatalogMeta")).sort()
    );
  });

  it("SiteAnalyticsSnapshot declares exactly the app's top-level fields", () => {
    expect(Object.keys(SiteAnalyticsSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("SiteAnalyticsSnapshot")).sort()
    );
  });

  it("RedditBotStats declares exactly the app's top-level fields", () => {
    // La foto pública del bot de Reddit. Un campo que el backend deja de escribir es una sección de
    // /estadisticas-reddit que se vacía en silencio, y —peor— es histórico que no se puede
    // recalcular después si el ledger ya se limpió.
    expect(Object.keys(RedditBotStatsModel.schema.obj).sort()).toEqual(
      appFields(appModel("RedditBotStats")).sort()
    );
  });

  it("RentalListing declares exactly the app's top-level fields", () => {
    // El directorio de alquileres: un campo que el backend deja de escribir es una columna que
    // /alquileres-uruguay deja de filtrar, y el filtro no falla — devuelve cero resultados, que es
    // indistinguible de "no hay nada en ese barrio".
    expect(Object.keys(RentalListingModel.schema.obj).sort()).toEqual(appFields(appModel("RentalListing")).sort());
  });

  it("RentalMeta declares exactly the app's top-level fields", () => {
    expect(Object.keys(RentalMetaModel.schema.obj).sort()).toEqual(appFields(appModel("RentalMeta")).sort());
  });

  it("PropertyOpportunitySnapshot declares exactly the app's public snapshot fields", () => {
    expect(Object.keys(PropertyOpportunitySnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("PropertyOpportunitySnapshot")).sort()
    );
    expect(PropertyOpportunitySnapshotModel.collection.name).toBe("propertyopportunitysnapshots");
  });

  it("SearchConsoleSnapshot declares exactly the app's top-level fields", () => {
    // El panel privado de Search Console: un campo que el backend agregue y el app no declare se
    // guarda igual pero no llega nunca a la pantalla, y la oportunidad que describe no existe para
    // quien la tiene que trabajar.
    expect(Object.keys(SearchConsoleSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("SearchConsoleSnapshot")).sort()
    );
  });

  it("SearchDemandQueue declares exactly the app's top-level fields", () => {
    // La cola de qué escribir. Un campo que el backend agregue y el app no declare se guarda pero
    // no llega a la pantalla, y esta cola sólo existe para que alguien la lea.
    expect(Object.keys(SearchDemandQueueModel.schema.obj).sort()).toEqual(
      appFields(appModel("SearchDemandQueue")).sort()
    );
  });

  it("SearchDemandQueue no inventa un resumen para los snapshots anteriores", () => {
    const field = SearchDemandQueueModel.schema.path("serpRun");
    expect(field).toBeDefined();
    expect(field.options.default).toBeUndefined();
    expect(field.options.required).not.toBe(true);
  });

  it("RevenuePlanSnapshot declares exactly the app's top-level fields", () => {
    // El plan de ingreso. Mismo riesgo que sus dos vecinos y uno propio: si el app no declara
    // `families`, la tabla que dice qué familia consume tráfico sin pagarlo se renderiza vacía y
    // parece que no hay brecha.
    expect(Object.keys(RevenuePlanSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("RevenuePlanSnapshot")).sort()
    );
  });

  it("SiteRevenueSnapshot declares exactly the app's top-level fields", () => {
    expect(Object.keys(SiteRevenueSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("SiteRevenueSnapshot")).sort()
    );
  });

  it("SitePageRanking declares exactly the app's top-level fields", () => {
    expect(Object.keys(SitePageRankingModel.schema.obj).sort()).toEqual(
      appFields(appModel("SitePageRanking")).sort()
    );
  });

  it("UsageInsightSnapshot declares exactly the app's top-level fields", () => {
    // El tablero privado de /estadisticas-de-uso. Un campo que el job escriba y el app no declare se
    // guarda igual pero la página nunca lo ve.
    expect(Object.keys(UsageInsightSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("UsageInsightSnapshot")).sort()
    );
    expect(UsageInsightSnapshotModel.collection.name).toBe("usageinsightsnapshots");
  });

  it("SiteTopPages declares exactly the app's top-level fields", () => {
    expect(Object.keys(SiteTopPagesModel.schema.obj).sort()).toEqual(appFields(appModel("SiteTopPages")).sort());
  });

  it("SiteTrafficSources declares exactly the app's top-level fields", () => {
    expect(Object.keys(SiteTrafficSourcesModel.schema.obj).sort()).toEqual(
      appFields(appModel("SiteTrafficSources")).sort()
    );
  });

  it("EquiparItem declares exactly the app's top-level fields", () => {
    expect(Object.keys(EquiparItemModel.schema.obj).sort()).toEqual(appFields(appModel("EquiparItem")).sort());
  });

  it("EquiparMeta declares exactly the app's top-level fields", () => {
    expect(Object.keys(EquiparMetaModel.schema.obj).sort()).toEqual(appFields(appModel("EquiparMeta")).sort());
  });

  it("MovilidadItem declares exactly the app's top-level fields", () => {
    // El directorio de monopatines/bicicletas eléctricas comparte forma con EquiparItem
    // (buildEquiparCatalog produce EquiparItem sea cual sea el registro inyectado), pero vive en su
    // propia colección — un campo que el backend agregue y el app no declare no llega a la ficha.
    expect(Object.keys(MovilidadItemModel.schema.obj).sort()).toEqual(appFields(appModel("MovilidadItem")).sort());
    expect(MovilidadItemModel.collection.name).toBe("movilidaditems");
  });

  it("MovilidadMeta declares exactly the app's top-level fields", () => {
    expect(Object.keys(MovilidadMetaModel.schema.obj).sort()).toEqual(appFields(appModel("MovilidadMeta")).sort());
    expect(MovilidadMetaModel.collection.name).toBe("movilidadmeta");
  });

  it("MovilidadListing declares exactly the app's top-level fields", () => {
    // Una fila por aviso del directorio con filtros de monopatines/bicicletas. Un campo que el
    // backend escriba y el app no declare es un filtro o una tarjeta que se queda sin ese dato.
    expect(Object.keys(MovilidadListingModel.schema.obj).sort()).toEqual(
      appFields(appModel("MovilidadListing")).sort()
    );
    expect(MovilidadListingModel.collection.name).toBe("movilidadlistings");
  });

  it("ProductosVidaItem declares exactly the app's top-level fields", () => {
    // /productos-que-te-cambian-la-vida-uruguay: la misma forma que MovilidadItem (buildEquiparCatalog
    // produce EquiparItem con cualquier registro), en su propia colección. El app fija el nombre de
    // la colección como texto: se verifica ese texto además del modelo del backend.
    expect(Object.keys(ProductosVidaItemModel.schema.obj).sort()).toEqual(appFields(appModel("ProductosVidaItem")).sort());
    expect(ProductosVidaItemModel.collection.name).toBe("productosvidaitems");
    expect(appModel("ProductosVidaItem")).toContain("'productosvidaitems'");
  });

  it("ProductosVidaMeta declares exactly the app's top-level fields", () => {
    expect(Object.keys(ProductosVidaMetaModel.schema.obj).sort()).toEqual(appFields(appModel("ProductosVidaMeta")).sort());
    expect(ProductosVidaMetaModel.collection.name).toBe("productosvidameta");
    expect(appModel("ProductosVidaMeta")).toContain("'productosvidameta'");
  });

  it("ProductosVidaListing declares exactly the app's top-level fields", () => {
    // Una fila por aviso, para las subpáginas de la v2. La v1 del app no la lee, pero un campo que el
    // backend escriba y el app no declare se perdería el día que la lea.
    expect(Object.keys(ProductosVidaListingModel.schema.obj).sort()).toEqual(
      appFields(appModel("ProductosVidaListing")).sort()
    );
    expect(ProductosVidaListingModel.collection.name).toBe("productosvidalistings");
    expect(appModel("ProductosVidaListing")).toContain("'productosvidalistings'");
  });

  it.each([
    ["IncubatedProject", IncubatedProjectModel, "incubatedprojects"],
    ["IncubatedProjectMeta", IncubatedProjectMetaModel, "incubatedprojectmetas"],
  ])("%s declares exactly the app's top-level fields", (name, model, collection) => {
    expect(Object.keys(model.schema.obj).sort()).toEqual(appFields(appModel(name)).sort());
    expect(model.collection.name).toBe(collection);
    expect(appModel(name)).toContain(`'${collection}'`);
  });

  it("EquiparSpecSnapshot declares exactly the app's top-level fields", () => {
    // El asesor de tamaño de /equipar-casa-uruguay/<categoria> (heladera, lavarropas, tv, aire).
    expect(Object.keys(EquiparSpecSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("EquiparSpecSnapshot")).sort()
    );
    expect(EquiparSpecSnapshotModel.collection.name).toBe("equiparspecsnapshots");
  });

  it("MovilidadSpecSnapshot declares exactly the app's top-level fields", () => {
    // Candidatos del asesor y medianas por tipo de /monopatines-electricos-uruguay.
    expect(Object.keys(MovilidadSpecSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("MovilidadSpecSnapshot")).sort()
    );
    expect(MovilidadSpecSnapshotModel.collection.name).toBe("movilidadspecsnapshots");
  });

  it("MovilidadModel declares exactly the app's top-level fields", () => {
    // Una fila por modelo de monopatín: /monopatines-electricos-uruguay/<modelo> y su comparador.
    expect(Object.keys(MovilidadModelModel.schema.obj).sort()).toEqual(appFields(appModel("MovilidadModel")).sort());
    expect(MovilidadModelModel.collection.name).toBe("movilidadmodels");
  });

  it("CharruaText declares exactly the app's top-level fields", () => {
    // El corpus del buscador de /mercado-it-uruguay: un campo que el backend escribe y el app no
    // declara es un filtro que devuelve cero resultados sin avisar.
    expect(Object.keys(CharruaTextModel.schema.obj).sort()).toEqual(appFields(appModel("CharruaText")).sort());
    expect(CharruaTextModel.collection.name).toBe("charruadevstexts");
  });

  it("CharruaSnapshot declares exactly the app's top-level fields", () => {
    expect(Object.keys(CharruaSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("CharruaSnapshot")).sort()
    );
    expect(CharruaSnapshotModel.collection.name).toBe("charruadevssnapshots");
  });

  it("PhoneModel declares exactly the app's top-level fields", () => {
    // El directorio de celulares: un campo que el backend escribe y el app no declara es un dato que
    // la ficha nunca muestra, sin error — y `ambiguousConditions`/`ambiguousDropped` son justo el
    // campo que decide si una página se publica (ver classes/phones/catalog.ts).
    expect(Object.keys(PhoneModelModel.schema.obj).sort()).toEqual(appFields(appModel("PhoneModel")).sort());
    expect(PhoneModelModel.collection.name).toBe("phonemodels");
  });

  it("PhoneMeta declares exactly the app's top-level fields", () => {
    expect(Object.keys(PhoneMetaModel.schema.obj).sort()).toEqual(appFields(appModel("PhoneMeta")).sort());
    expect(PhoneMetaModel.collection.name).toBe("phonemeta");
  });

  it("the used-car public models declare exactly the app's fields", () => {
    // El directorio de autos: un campo que el backend escribe y el app no declara es un dato que la
    // página nunca muestra, sin error.
    expect(Object.keys(CarCatalogMetaModel.schema.obj).sort()).toEqual(appFields(appModel("CarCatalogMeta")).sort());
    expect(Object.keys(CarMarketSnapshotModel.schema.obj).sort()).toEqual(appFields(appModel("CarMarketSnapshot")).sort());
    expect(Object.keys(CarOpportunitySnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("CarOpportunitySnapshot")).sort()
    );
    expect(CarCatalogMetaModel.collection.name).toBe("carcatalogmetas");
    expect(CarMarketSnapshotModel.collection.name).toBe("carmarketsnapshots");
    expect(CarOpportunitySnapshotModel.collection.name).toBe("caropportunitysnapshots");
  });

  it("StoreProfile declares exactly the app's top-level fields", () => {
    // Las fichas de /tiendas-online-uruguay: una señal que el backend guarda y el app no declara es
    // un bloque de la ficha que desaparece sin error, y la ficha pasa a decir menos de lo que sabemos.
    expect(Object.keys(StoreProfileModel.schema.obj).sort()).toEqual(appFields(appModel("StoreProfile")).sort());
  });
  it("PriceEventSnapshot declares exactly the app's top-level fields", () => {
    // El snapshot de CyberLunes/Black Friday: un campo que el backend deja de escribir es una
    // columna que /ciberlunes-y-black-friday-uruguay deja de mostrar, sin error visible.
    expect(Object.keys(PriceEventSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("PriceEventSnapshot")).sort()
    );
    expect(PriceEventSnapshotModel.collection.name).toBe("priceeventsnapshots");
  });

  it("writes the collections the app already reads — not mongoose's guess", () => {
    expect(PricePredictionModel.collection.name).toBe("pricepredictions");
    expect(MoveExplanationModel.collection.name).toBe("moveexplanations");
    expect(ChairTierSnapshotModel.collection.name).toBe("chairtiersnapshots");
    expect(ChairCatalogProductModel.collection.name).toBe("chaircatalogproducts");
    expect(ChairCatalogMetaModel.collection.name).toBe("chaircatalogmeta");
    expect(RedditBotStatsModel.collection.name).toBe("redditbotstats");
    expect(SiteAnalyticsSnapshotModel.collection.name).toBe("siteanalyticssnapshots");
    expect(RentalListingModel.collection.name).toBe("rentallistings");
    expect(RentalMetaModel.collection.name).toBe("rentalmetas");
    expect(SearchConsoleSnapshotModel.collection.name).toBe("searchconsolesnapshots");
    expect(SiteRevenueSnapshotModel.collection.name).toBe("siterevenuesnapshots");
    expect(SitePageRankingModel.collection.name).toBe("sitepagerankings");
    expect(SiteTopPagesModel.collection.name).toBe("sitetoppages");
    expect(SiteTrafficSourcesModel.collection.name).toBe("sitetrafficsources");
    expect(EquiparItemModel.collection.name).toBe("equiparitems");
    expect(EquiparMetaModel.collection.name).toBe("equiparmeta");
    expect(StoreProfileModel.collection.name).toBe("storeprofiles");
    expect(PhoneModelModel.collection.name).toBe("phonemodels");
    expect(PhoneMetaModel.collection.name).toBe("phonemeta");
  });
  it("EquiparListing declares exactly the app's top-level fields", () => {
    // Una fila por aviso para /equipar-casa-uruguay/productos. Un campo que el backend deja de
    // escribir es un filtro del directorio que se vacía en silencio.
    expect(Object.keys(EquiparListingModel.schema.obj).sort()).toEqual(
      appFields(appModel("EquiparListing")).sort()
    );
  });


  it("las tres colecciones de motos declaran exactamente los campos del app", () => {
    // El directorio de /motos-usadas-uruguay y el informe de su mercado. Un campo que el backend
    // escriba y el app no declare se guarda igual y no llega nunca a la pantalla; y `motocatalog`
    // además lo lee el comparador de transporte, que toma de ahí el precio de entrada del modo moto.
    expect(Object.keys(MotoCatalogModel.schema.obj).sort()).toEqual(appFields(appModel("MotoCatalog")).sort());
    expect(MotoCatalogModel.collection.name).toBe("motocatalog");
    expect(Object.keys(MotoCatalogMetaModel.schema.obj).sort()).toEqual(
      appFields(appModel("MotoCatalogMeta")).sort()
    );
    expect(MotoCatalogMetaModel.collection.name).toBe("motocatalogmetas");
    expect(Object.keys(MotoMarketSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("MotoMarketSnapshot")).sort()
    );
    expect(MotoMarketSnapshotModel.collection.name).toBe("motomarketsnapshots");
  });

  it("las cuatro colecciones públicas de computadoras declaran exactamente los campos del app", () => {
    // /computadoras-usadas-uruguay y /precios-componentes-pc-uruguay. El catálogo y la tabla de
    // piezas son `strict: false` en los dos lados (la fila entera la arma classes/computadoras/); lo
    // que se fija acá es la clave única y el nombre de la colección: uno mal escrito deja la página
    // en «el relevamiento está arrancando» para siempre, sin un error.
    expect(Object.keys(ComputerCatalogModel.schema.obj).sort()).toEqual(appFields(appModel("ComputerCatalog")).sort());
    expect(ComputerCatalogModel.collection.name).toBe("computercatalog");
    expect(appModel("ComputerCatalog")).toContain("'computercatalog'");
    expect(Object.keys(ComputerPartModel.schema.obj).sort()).toEqual(appFields(appModel("ComputerPart")).sort());
    expect(ComputerPartModel.collection.name).toBe("computerparts");
    expect(appModel("ComputerPart")).toContain("'computerparts'");
    expect(Object.keys(ComputerPartOfferModel.schema.obj).sort()).toEqual(appFields(appModel("ComputerPartOffer")).sort());
    expect(ComputerPartOfferModel.collection.name).toBe("computerpartoffers");
    // Un gabinete no tiene datos técnicos: su `facts` vacío se guarda igual (el 23/12/2026 faltaba en
    // 553 ofertas y la lista de componentes contestaba con error).
    expect(ComputerPartOfferModel.schema.get("minimize")).toBe(false);
    expect(appModel("ComputerPartOffer")).toContain("'computerpartoffers'");
    expect(Object.keys(ComputerComparableModel.schema.obj).sort()).toEqual(appFields(appModel("ComputerComparable")).sort());
    expect(ComputerComparableModel.collection.name).toBe("computercomparables");
    expect(appModel("ComputerComparable")).toContain("'computercomparables'");
    expect(Object.keys(PcGameModel.schema.obj).sort()).toEqual(appFields(appModel("PcGame")).sort());
    expect(PcGameModel.collection.name).toBe("pcgames");
    expect(appModel("PcGame")).toContain("'pcgames'");
    expect(Object.keys(ComputerMetaModel.schema.obj).sort()).toEqual(appFields(appModel("ComputerMeta")).sort());
    expect(ComputerMetaModel.collection.name).toBe("computermetas");
    expect(appModel("ComputerMeta")).toContain("'computermetas'");
  });

  it("repuestos: rows and meta match the app's models", () => {
    expect(Object.keys(CarPartListingModel.schema.obj).sort()).toEqual(appFields(appModel("CarPartListing")).sort());
    expect(CarPartListingModel.collection.name).toBe("carpartlistings");
    expect(appModel("CarPartListing")).toContain("'carpartlistings'");
    expect(Object.keys(CarPartMetaModel.schema.obj).sort()).toEqual(appFields(appModel("CarPartMeta")).sort());
    expect(CarPartMetaModel.collection.name).toBe("carpartmetas");
    expect(appModel("CarPartMeta")).toContain("'carpartmetas'");
  });

  it("las dos colecciones de cortadoras de césped declaran exactamente los campos del app", () => {
    // /cortadoras-de-cesped-uruguay. Un campo que el job escriba y el app no declare no llega a la
    // tarjeta, y una colección mal escrita deja la página en «el relevamiento está arrancando».
    expect(Object.keys(CortacespedListingModel.schema.obj).sort()).toEqual(appFields(appModel("CortacespedListing")).sort());
    expect(CortacespedListingModel.collection.name).toBe("cortacespedlistings");
    expect(appModel("CortacespedListing")).toContain("'cortacespedlistings'");
    expect(Object.keys(CortacespedMetaModel.schema.obj).sort()).toEqual(appFields(appModel("CortacespedMeta")).sort());
    expect(CortacespedMetaModel.collection.name).toBe("cortacespedmetas");
    expect(appModel("CortacespedMeta")).toContain("'cortacespedmetas'");
  });

  it("las dos colecciones de contenedores declaran exactamente los campos del app", () => {
    // /casas-contenedor-uruguay y /contenedores-uruguay: mismas dos reglas que cortadoras.
    expect(Object.keys(ContenedorListingModel.schema.obj).sort()).toEqual(appFields(appModel("ContenedorListing")).sort());
    expect(ContenedorListingModel.collection.name).toBe("contenedorlistings");
    expect(appModel("ContenedorListing")).toContain("'contenedorlistings'");
    expect(Object.keys(ContenedorMetaModel.schema.obj).sort()).toEqual(appFields(appModel("ContenedorMeta")).sort());
    expect(ContenedorMetaModel.collection.name).toBe("contenedormetas");
    expect(appModel("ContenedorMeta")).toContain("'contenedormetas'");
  });

  it("las dos colecciones de equipos solares declaran exactamente los campos del app", () => {
    // /paneles-solares-uruguay/equipos: mismas dos reglas que cortadoras.
    expect(Object.keys(SolarListingModel.schema.obj).sort()).toEqual(appFields(appModel("SolarListing")).sort());
    expect(SolarListingModel.collection.name).toBe("solarlistings");
    expect(appModel("SolarListing")).toContain("'solarlistings'");
    expect(Object.keys(SolarMetaModel.schema.obj).sort()).toEqual(appFields(appModel("SolarMeta")).sort());
    expect(SolarMetaModel.collection.name).toBe("solarmetas");
    expect(appModel("SolarMeta")).toContain("'solarmetas'");
  });

  it("TecnologiaListing y TecnologiaMeta declaran exactamente los campos del app", () => {
    expect(Object.keys(TecnologiaListingModel.schema.obj).sort()).toEqual(appFields(appModel("TecnologiaListing")).sort());
    expect(TecnologiaListingModel.collection.name).toBe("tecnologialistings");
    expect(appModel("TecnologiaListing")).toContain("'tecnologialistings'");
    expect(Object.keys(TecnologiaMetaModel.schema.obj).sort()).toEqual(appFields(appModel("TecnologiaMeta")).sort());
    expect(TecnologiaMetaModel.collection.name).toBe("tecnologiametas");
    expect(appModel("TecnologiaMeta")).toContain("'tecnologiametas'");
  });

  it("TransportSnapshot declares exactly the app's top-level fields", () => {
    // La foto del comparador de transporte. El app la sirve entera en cada carga de
    // /conviene-auto-moto-o-omnibus-uruguay: un campo que el backend escriba y el app no declare se
    // guarda igual y no llega nunca a la pantalla, y la página queda comparando con menos de lo que
    // el job midió.
    expect(Object.keys(TransportSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("TransportSnapshot")).sort()
    );
    expect(TransportSnapshotModel.collection.name).toBe("transportsnapshots");
  });

  it("SeoIndexAllowlist declares exactly the app's top-level fields", () => {
    // La lista blanca de indexación de las fichas de alquiler: un campo que el backend escriba y el
    // app no declare nunca llega al lector, y acá el lector decide qué se desindexa.
    expect(Object.keys(SeoIndexAllowlistModel.schema.obj).sort()).toEqual(
      appFields(appModel("SeoIndexAllowlist")).sort()
    );
    expect(SeoIndexAllowlistModel.collection.name).toBe("seoindexallowlists");
  });

  it("UsefulAppsSnapshot declares exactly the app's top-level fields", () => {
    // La foto semanal de las tiendas para /apps-utiles-uruguay: un campo que el job escriba y el app
    // no declare se guarda igual, pero la ruta no lo ve nunca.
    expect(Object.keys(UsefulAppsSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("UsefulAppsSnapshot")).sort()
    );
    expect(UsefulAppsSnapshotModel.collection.name).toBe("usefulappssnapshots");
  });

  it("LrmSnapshot declares exactly the app's top-level fields", () => {
    // Las licitaciones de LRM para /letras-de-regulacion-monetaria-uruguay: si el app no declara
    // `calendar`, la página se queda sin «próxima licitación» y cae al calendario horneado sin
    // que nada falle.
    expect(Object.keys(LrmSnapshotModel.schema.obj).sort()).toEqual(appFields(appModel("LrmSnapshot")).sort());
    expect(LrmSnapshotModel.collection.name).toBe("lrmsnapshots");
  });

  it("IneRentSnapshot declares exactly the app's top-level fields", () => {
    expect(Object.keys(IneRentSnapshotModel.schema.obj).sort()).toEqual(appFields(appModel("IneRentSnapshot")).sort());
    expect(IneRentSnapshotModel.collection.name).toBe("inerentsnapshots");
  });

  it("RedditOpportunity declares exactly the app's top-level fields", () => {
    // Dos dueños sobre el mismo documento: el job escribe el veredicto y el app el estado de
    // trabajo. Un campo que uno de los dos no declare se pierde en silencio — el estado "respondido"
    // que el job no conoce lo pisaría el próximo upsert si alguna vez lo tocara.
    expect(Object.keys(RedditOpportunityModel.schema.obj).sort()).toEqual(
      appFields(appModel("RedditOpportunity")).sort()
    );
    expect(RedditOpportunityModel.collection.name).toBe("redditopportunities");
  });

  it("RedditOpportunityMeta declares exactly the app's top-level fields", () => {
    expect(Object.keys(RedditOpportunityMetaModel.schema.obj).sort()).toEqual(
      appFields(appModel("RedditOpportunityMeta")).sort()
    );
    expect(RedditOpportunityMetaModel.collection.name).toBe("redditopportunitymetas");
  });

  it("ArmadorSnapshot declares exactly the app's top-level fields", () => {
    // El directorio de /armadores-de-muebles-montevideo: un campo que el job escriba y el app no
    // declare (las notas de una fuente caída, la fecha de Google) se guarda y la página no lo ve.
    expect(Object.keys(ArmadorSnapshotModel.schema.obj).sort()).toEqual(
      appFields(appModel("ArmadorSnapshot")).sort()
    );
    expect(ArmadorSnapshotModel.collection.name).toBe("armadorsnapshots");
  });
  // /apps-hechas-en-uruguay/<slug>: el script y el job escriben fichas y capturas; el app las lee.
  it("AppUy declares exactly the app's top-level fields", () => {
    expect(Object.keys(AppUyModel.schema.obj).sort()).toEqual(appFields(appModel("AppUy")).sort());
    expect(AppUyModel.collection.name).toBe("hechasenuyapps");
    expect(appModel("AppUy")).toContain("'hechasenuyapps'");
  });

  it("AppUyShot declares exactly the app's top-level fields", () => {
    expect(Object.keys(AppUyShotModel.schema.obj).sort()).toEqual(appFields(appModel("AppUyShot")).sort());
    expect(AppUyShotModel.collection.name).toBe("hechasenuyshots");
    expect(appModel("AppUyShot")).toContain("'hechasenuyshots'");
  });

  // La cola de TikTok: el app escribe los videos que manda la OMEN 15 y el job escribe `analysis` y
  // la cola. Un campo de un solo lado se pierde en silencio (docs/app/TIKTOK_DEMAND.md).
  it("las tres colecciones de la demanda de TikTok declaran exactamente los campos del app", () => {
    for (const [model, name, collection] of [
      [TiktokDemandVideoModel, "TiktokDemandVideo", "tiktokdemandvideos"],
      [TiktokDemandQueueModel, "TiktokDemandQueue", "tiktokdemandqueues"],
      [TiktokDemandMetaModel, "TiktokDemandMeta", "tiktokdemandmetas"],
    ] as const) {
      expect(Object.keys(model.schema.obj).sort()).toEqual(appFields(appModel(name)).sort());
      expect(model.collection.name).toBe(collection);
      expect(appModel(name)).toContain(`'${collection}'`);
    }
  });

  // Las páginas de los videos y la lista de TikTok: el job escribe, el app lee, y el app guarda los textos
  // que manda la OMEN 15 (docs/app/VIDEO_PAGINAS.md, docs/app/TIKTOK_URUGUAY.md).
  it("las cinco colecciones de los videos declaran exactamente los campos del app", () => {
    for (const [model, name, collection] of [
      [VideoPageModel, "VideoPage", "videopages"],
      [VideoTranscriptModel, "VideoTranscript", "videotranscripts"],
      [VideoWeeklyModel, "VideoWeekly", "videoweeklies"],
      [TiktokClipModel, "TiktokClip", "tiktokclips"],
      [TiktokAccountModel, "TiktokAccount", "tiktokaccounts"],
    ] as const) {
      expect(Object.keys(model.schema.obj).sort()).toEqual(appFields(appModel(name)).sort());
      expect(model.collection.name).toBe(collection);
      expect(appModel(name)).toContain(`'${collection}'`);
    }
  });

  // Los escenarios del dólar: el job escribe el libro de proyecciones, las evaluaciones y la meta;
  // el app las sirve. El libro se puntúa: un campo de un solo lado se pierde para siempre.
  it("las tres colecciones de escenarios declaran exactamente los campos del app", () => {
    for (const [model, name, collection] of [
      [ScenarioForecastModel, "ScenarioForecast", "scenarioforecasts"],
      [ScenarioEvaluationModel, "ScenarioEvaluation", "scenarioevaluations"],
      [ScenarioMetaModel, "ScenarioMeta", "scenariometas"],
    ] as const) {
      expect(Object.keys(model.schema.obj).sort()).toEqual(appFields(appModel(name)).sort());
      expect(model.collection.name).toBe(collection);
      expect(appModel(name)).toContain(`'${collection}'`);
    }
  });
});
