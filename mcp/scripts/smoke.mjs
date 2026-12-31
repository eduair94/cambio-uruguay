// Live smoke test: every site-backed handler against production (or SITE_BASE_URL).
// Not part of `npm test` (network). Run after `npm run build`: `npm run smoke`.

import { httpSiteApi } from "../dist/site.js";
import { geocodeAddress, searchRentals } from "../dist/rentals/search.js";
import { getRental } from "../dist/rentals/detail.js";
import { rankRentalsForHousehold } from "../dist/rentals/household.js";
import { compareNeighborhoods, estimateFairRent, rentalMarketStats } from "../dist/rentals/market.js";
import { findPropertyOpportunities } from "../dist/rentals/opportunities.js";
import { searchUsedCars } from "../dist/cars/search.js";
import { carDeclaredRisks, carMarketReport, carModelPrices, findCarOpportunities, getCar } from "../dist/cars/market.js";
import { findComputerOpportunities, getUsedComputer, searchUsedComputers } from "../dist/computers/search.js";
import { canComputerRunGame } from "../dist/computers/games.js";
import { computerPartPrices } from "../dist/computers/parts.js";
import { recommendUsedComputer } from "../dist/computers/recommend.js";
import { listDirectories, searchProducts } from "../dist/products/search.js";
import { planHomeSetup } from "../dist/products/home.js";
import { checkOnlineStore } from "../dist/products/stores.js";
import { supermarketPrices } from "../dist/products/groceries.js";
import { SITE_DATA, SITE_DATA_KEYS } from "../dist/data/registry.js";
import { getSiteData } from "../dist/data/tool.js";
import { searchDirectory, SEARCHABLE_DIRECTORIES } from "../dist/directories/search.js";
import { readPage, searchSite, siteSections } from "../dist/sitio/site.js";

const site = httpSiteApi(process.env.SITE_BASE_URL || undefined);
let failures = 0;
const results = {};

async function run(name, fn) {
  const t = Date.now();
  try {
    const out = await fn();
    results[name] = out;
    const first = out.text.split("\n").slice(0, 2).join(" | ");
    console.log(`OK   ${name} (${Date.now() - t} ms): ${first.slice(0, 180)}`);
  } catch (error) {
    failures++;
    console.log(`FAIL ${name} (${Date.now() - t} ms): ${error.message}`);
  }
}

await run("geocode_uy_address", () => geocodeAddress(site, { address: "18 de Julio 1234", department: "Montevideo" }));
await run("search_rentals", () => searchRentals(site, { department: "Montevideo", types: ["apartamento"], bedrooms: 2, priceMaxUyu: 35000, pets: true, perPage: 3 }));
await run("search_rentals near address", () => searchRentals(site, { department: "Montevideo", near: "Avenida Rivera 2500", radiusKm: 2, types: ["vivienda"], perPage: 3 }));
await run("search_rentals near point", () => searchRentals(site, { near: "-34.918,-56.166", radiusKm: 1.5, types: ["vivienda"], perPage: 3 }));
const firstKey = results.search_rentals?.data.items?.[0]?.key;
if (firstKey) await run("get_rental", () => getRental(site, { key: firstKey }));
await run("rank_rentals_for_household", () =>
  rankRentalsForHousehold(site, {
    people: [{ label: "Ana", incomeUyu: 90000, remoteDays: 2, destinations: [{ label: "Trabajo", address: "18 de Julio 1234", daysPerWeek: 3 }] }],
    housingBudgetUyu: 35000,
    minBedrooms: 1,
    limit: 3,
  })
);
await run("rental_market_stats", () => rentalMarketStats(site, { department: "Montevideo", type: "apartamento", bedrooms: 2 }));
await run("estimate_fair_rent", () =>
  estimateFairRent(site, { department: "Montevideo", neighborhood: "Pocitos", type: "apartamento", bedrooms: 2, bathrooms: 1, areaM2: 60, askingPrice: 38000 })
);
await run("compare_neighborhoods", () => compareNeighborhoods(site, { neighborhoods: ["Pocitos", "Cordón", "Malvín"] }));
await run("compare_neighborhoods safety", () => compareNeighborhoods(site, { department: "Montevideo", rankBy: "safety", limit: 5 }));
await run("find_property_opportunities", () => findPropertyOpportunities(site, { department: "Montevideo", perPage: 3 }));
await run("find_property_opportunities sale", () => findPropertyOpportunities(site, { operation: "sale", perPage: 3 }));
await run("search_used_cars", () => searchUsedCars(site, { brand: "Chevrolet", model: "Onix", priceMaxUsd: 16000, limit: 3 }));
await run("search_used_cars 0 km, electric", () => searchUsedCars(site, { condition: "new", fuel: "electrico", priceMaxUsd: 17000, limit: 3 }));
await run("search_used_cars brand it files under another", () => searchUsedCars(site, { condition: "all", brand: "JMEV", model: "EV3", limit: 3 }));
const carKey = results.search_used_cars?.data.items?.[0]?.key;
if (carKey) await run("get_car", () => getCar(site, { key: carKey }));
await run("find_car_opportunities", () => findCarOpportunities(site, { limit: 3 }));
await run("car_model_prices", () => carModelPrices(site, { brand: "Volkswagen", model: "Gol", year: 2015 }));
await run("car_declared_risks", () => carDeclaredRisks(site, { category: "deuda", limit: 3 }));
await run("car_market_report budgets", () => carMarketReport(site, { budgetUsd: 9000 }));
await run("car_market_report depreciation", () => carMarketReport(site, { section: "depreciation", model: "Onix" }));
await run("recommend_used_computer server", () => recommendUsedComputer(site, { purpose: "servidor", budgetUsd: 400 }));
await run("recommend_used_computer study, pesos", () => recommendUsedComputer(site, { purpose: "estudio", budgetUyu: 15000, limit: 3 }));
await run("recommend_used_computer gaming, big pool", () => recommendUsedComputer(site, { purpose: "gaming", budgetUsd: 1500, limit: 3 }));
const computerKey = results["recommend_used_computer server"]?.data.items?.[0]?.key;
if (computerKey) await run("get_used_computer", () => getUsedComputer(site, { key: computerKey }));
if (computerKey) await run("can_computer_run_game", () => canComputerRunGame(site, { key: computerKey, game: "Resident Evil" }));
await run("search_used_computers games", () => searchUsedComputers(site, { games: ["Resident Evil 4"], limit: 3 }));
await run("search_used_computers", () => searchUsedComputers(site, { gpu: "NVIDIA RTX 3060", ramMinGb: 16, limit: 3 }));
await run("search_used_computers cpu", () => searchUsedComputers(site, { cpu: "Ryzen 5 5600G", sort: "price_asc", limit: 3 }));
await run("find_computer_opportunities", () => findComputerOpportunities(site, { kind: "computadoras", limit: 3 }));
await run("computer_part_prices", () => computerPartPrices(site, { text: "16gb ddr4 so-dimm" }));
await run("computer_part_prices builds", () => computerPartPrices(site, {}));
await run("list_directories", () => listDirectories(site));
await run("search_products", () => searchProducts(site, { text: "heladera", limit: 3 }));
await run("search_products phones", () => searchProducts(site, { vertical: "celulares", text: "iphone", limit: 3 }));
await run("search_products scooters", () => searchProducts(site, { vertical: "monopatines", condition: "new", maxPriceUyu: 30000, limit: 3 }));
await run("search_products e-bikes", () => searchProducts(site, { vertical: "bicicletas-electricas", condition: "used", limit: 3 }));
await run("plan_home_setup", () => planHomeSetup(site, { level: "minima", have: ["heladera", "colchón"] }));
await run("check_online_store", () => checkOnlineStore(site, { name: "temu" }));
await run("supermarket_prices", () => supermarketPrices(site, { text: "aceite", department: "Montevideo", limit: 3 }));
await run("search_site", () => searchSite(site, { query: "cuanto puedo traer por courier sin pagar impuestos" }));
await run("search_site navigation", () => searchSite(site, { query: "alquileres" }));
await run("read_page", () => readPage(site, { page: "https://cambio-uruguay.com/alquilar-en-uruguay" }));
const directoryNeeds = { negocios: { filters: ["rubro=dentistas"] }, descuentos: { text: "farmashop" } };
for (const directory of SEARCHABLE_DIRECTORIES)
  await run(`search_directory ${directory}`, async () => {
    const out = await searchDirectory(site, { directory, limit: 3, ...directoryNeeds[directory] });
    if (!out.data.items.length) throw new Error("no rows: the API changed shape, or the directory is empty");
    return out;
  });
// The datasets that need no parameter; the rest need the key of a row that may be gone tomorrow.
for (const dataset of SITE_DATA_KEYS.filter((key) => !SITE_DATA[key].needs))
  await run(`get_site_data ${dataset}`, () => getSiteData(site, { dataset }));
await run("site_sections", () => siteSections(site));

console.log(failures ? `\n${failures} failure(s)` : "\nall green");
process.exit(failures ? 1 : 0);
