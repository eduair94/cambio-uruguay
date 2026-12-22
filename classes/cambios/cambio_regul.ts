/**
 * CambioRegul - Exchange rate scraper for Cambio Regul S.A.
 *
 * The page draws its board from a public Firestore collection (`currency`), read anonymously by every
 * visitor. We read that same collection and identify each currency by its ISO `code`, never by the
 * label: on 2026-12-14 the casa recreated the dollar as «dolar» (no accent), the DOM reader only knew
 * «dólar», and the site lost Regul's USD for eight days without any error, because the other three
 * currencies kept arriving. Puppeteer over the rendered page stays as the fallback.
 */

import axios from "axios";
import puppeteer from "puppeteer";
import { CambioObj } from "../../interfaces/Cambio";
import { Cambio } from "../cambio";

const BOARD_URL = "https://firestore.googleapis.com/v1/projects/cambioregul-webpage/databases/(default)/documents/currency";

const NAMES: Record<string, string> = { USD: "Dolar", ARS: "Peso", BRL: "Real", EUR: "Euro" };

// Firestore's REST API types every number: 8 arrives as { integerValue: "8" }, 6.75 as { doubleValue: 6.75 }.
const amount = (field: any): number => Number(field?.doubleValue ?? field?.integerValue ?? field?.stringValue?.replace(",", "."));

/**
 * Rows of the casa's own board. Throws when the dollar is missing: a board without USD is a reading
 * gone wrong, and returning the rest would hide it behind a healthy-looking origin.
 */
export function regulRows(payload: any): CambioObj[] {
  const rows: CambioObj[] = [];
  for (const { fields } of payload?.documents ?? []) {
    const code = String(fields?.code?.stringValue ?? "").trim().toUpperCase();
    const buy = amount(fields?.buyPrice);
    const sell = amount(fields?.sellPrice);
    if (!NAMES[code] || !(buy > 0) || !(sell > 0) || rows.some((r) => r.code === code)) continue;
    rows.push({ code, type: "", name: NAMES[code], buy, sell });
  }
  if (!rows.some((r) => r.code === "USD")) throw new Error("Cambio Regul: la pizarra no trae el dólar");
  return rows;
}

class CambioRegul extends Cambio {
  name = "Cambio Regul";
  bcu = "https://www.bcu.gub.uy/Servicios-Financieros-SSF/Paginas/InformacionInstitucion.aspx?nroinst=2577";
  private conversions = {
    Dolar: {
      code: "USD",
      type: "",
    },
    Peso: {
      code: "ARS",
      type: "",
    },
    Real: {
      code: "BRL",
      type: "",
    },
    Euro: {
      code: "EUR",
      type: "",
    },
  };
  website = "https://cambioregulsa.com/";
  favicon = "https://cambioregulsa.com/";

  async get_data(): Promise<CambioObj[]> {
    try {
      const { data } = await axios.get(BOARD_URL, { timeout: 15000 });
      return regulRows(data);
    } catch (error: any) {
      console.error("Cambio Regul: falló la lectura directa, se prueba con el navegador:", error?.message);
    }
    return this.fromBrowser();
  }

  private async fromBrowser(): Promise<CambioObj[]> {
    let browser = null;

    try {
      console.log("Launching Puppeteer browser...");

      // Launch browser with optimized settings
      browser = await puppeteer.launch({
        headless: true,
        executablePath: "/usr/bin/google-chrome-stable", // Adjust this path if necessary
        args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-accelerated-2d-canvas", "--no-first-run", "--no-zygote", "--disable-gpu"],
        timeout: 30000,
      });

      const page = await browser.newPage();

      // Set user agent to appear as a real browser
      await page.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36");

      // Set viewport
      await page.setViewport({ width: 1920, height: 1080 });

      console.log("Navigating to https://cambioregulsa.com/...");

      // Navigate to the website with extended timeout
      await page.goto("https://cambioregulsa.com/", {
        waitUntil: "networkidle2",
        timeout: 30000,
      });

      console.log("Page loaded, waiting for exchange rate content...");

      // Wait for content to load - try multiple selectors that might contain the data
      const possibleSelectors = ["table", ".cotizaciones", ".exchange-rates", '[data-testid="rates"]', ".currency", ".rate", "tbody tr", ".grid", ".flex", "ul li"];

      let dataFound = false;
      let extractedData: any[] = [];

      // Try different strategies to find the data
      for (const selector of possibleSelectors) {
        try {
          console.log(`Trying selector: ${selector}`);

          // Wait for potential elements
          await page.waitForSelector(selector, { timeout: 5000 }); // Extract data using the current selector
          const data = await page.evaluate((sel) => {
            const elements = document.querySelectorAll(sel);
            const results: any[] = [];

            elements.forEach((element, index) => {
              const text = element.textContent || "";

              // Special handling for tables - look for table rows with currency data
              if (sel === "table" || element.tagName === "TABLE") {
                const rows = element.querySelectorAll("tbody tr");
                rows.forEach((row) => {
                  const cells = row.querySelectorAll("td");
                  if (cells.length >= 3) {
                    const currencyCell = cells[0].textContent?.trim() || "";
                    const buyCell = cells[1].textContent?.trim() || "";
                    const sellCell = cells[2].textContent?.trim() || "";

                    // Extract currency name and numbers
                    const currencyMatch = currencyCell.match(/(d[oó]lar|peso|real|euro)/i);
                    const buyNumber = parseFloat(buyCell.replace(",", "."));
                    const sellNumber = parseFloat(sellCell.replace(",", "."));

                    if (currencyMatch && !isNaN(buyNumber) && !isNaN(sellNumber)) {
                      let currency = currencyMatch[1].toLowerCase();
                      // Normalize currency names
                      if (currency === "dólar") currency = "dolar";

                      results.push({
                        currency: currency.charAt(0).toUpperCase() + currency.slice(1),
                        buy: buyNumber,
                        sell: sellNumber,
                        text: `${currency} ${buyNumber} ${sellNumber}`,
                      });
                    }
                  }
                });
                return results;
              }

              // Fallback: Look for currency patterns in text
              const currencyPatterns = [/dolar|usd|\$/i, /euro|eur|€/i, /peso|ars|\$/i, /real|brl|r\$/i];

              // Look for number patterns (exchange rates)
              const numberPatterns = text.match(/\d+[.,]\d+/g) || [];

              // If we find currency keywords and numbers, this might be our data
              const hasCurrency = currencyPatterns.some((pattern) => pattern.test(text));
              const hasNumbers = numberPatterns.length >= 2; // Should have buy and sell rates

              if (hasCurrency && hasNumbers) {
                results.push({
                  element: index,
                  text: text.trim(),
                  numbers: numberPatterns,
                  html: element.innerHTML,
                });
              }
            });

            return results;
          }, selector);

          if (data.length > 0) {
            console.log(`Found potential data with selector ${selector}:`, data);
            extractedData = data;
            dataFound = true;
            break;
          }
        } catch (error) {
          // Continue trying next selector
          continue;
        }
      }

      // If we still don't have data, try to extract from any table-like structure
      if (!dataFound) {
        console.log("Trying to extract from any table structure...");

        extractedData = await page.evaluate(() => {
          const results: any[] = [];

          // Look for any element that might contain structured data
          const allElements = document.querySelectorAll("*");

          allElements.forEach((element, index) => {
            const text = element.textContent || "";

            // Look for patterns like "Dolar 40.5 41.5" or similar
            const patterns = [/dolar.*?(\d+[.,]\d+).*?(\d+[.,]\d+)/i, /euro.*?(\d+[.,]\d+).*?(\d+[.,]\d+)/i, /peso.*?(\d+[.,]\d+).*?(\d+[.,]\d+)/i, /real.*?(\d+[.,]\d+).*?(\d+[.,]\d+)/i];

            patterns.forEach((pattern, patternIndex) => {
              const match = text.match(pattern);
              if (match) {
                const currencies = ["Dolar", "Euro", "Peso", "Real"];
                results.push({
                  currency: currencies[patternIndex],
                  buy: parseFloat(match[1].replace(",", ".")),
                  sell: parseFloat(match[2].replace(",", ".")),
                  text: text.trim(),
                });
              }
            });
          });

          return results;
        });

        console.log("Pattern extraction results:", extractedData);
      }

      // If we still don't have properly structured data, try one more approach
      if (extractedData.length === 0) {
        console.log("Trying to extract all text and parse manually...");

        const pageText = await page.evaluate(() => document.body.textContent || "");
        console.log("Full page text (first 500 chars):", pageText.substring(0, 500));

        // Manual parsing approach
        const lines = pageText
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.length > 0);

        for (const line of lines) {
          // Look for lines that might contain exchange rate data
          const currencyMatch = line.match(/(dolar|euro|peso|real)/i);
          const numberMatches = line.match(/\d+[.,]\d+/g);

          if (currencyMatch && numberMatches && numberMatches.length >= 2) {
            const currency = currencyMatch[1];
            const buy = parseFloat(numberMatches[0].replace(",", "."));
            const sell = parseFloat(numberMatches[1].replace(",", "."));

            if (buy > 0 && sell > 0 && sell > buy) {
              extractedData.push({
                currency: currency.charAt(0).toUpperCase() + currency.slice(1).toLowerCase(),
                buy,
                sell,
                text: line,
              });
            }
          }
        }
      }

      console.log("Final extracted data:", extractedData);

      // Convert extracted data to the expected format
      const result: CambioObj[] = [];

      for (const item of extractedData) {
        const currencyName = item.currency || this.guessCurrency(item.text);
        const conversion = this.conversions[currencyName];

        if (conversion) {
          result.push({
            code: conversion.code,
            type: conversion.type,
            name: currencyName,
            buy: item.buy || this.extractNumber(item.text, 0),
            sell: item.sell || this.extractNumber(item.text, 1),
          });
        }
      }

      // Remove duplicates
      const uniqueResult = result.filter((item, index, arr) => arr.findIndex((other) => other.code === item.code) === index);

      if (uniqueResult.length === 0) {
        throw new Error("No valid exchange rate data found on the page");
      }

      console.log("Successfully extracted exchange rates:", uniqueResult);
      return uniqueResult;
    } catch (error) {
      console.error("Error during scraping:", error);
    } finally {
      if (browser) {
        console.log("Closing browser...");
        await browser.close();
      }
    }
  }

  // Helper method to guess currency from text
  private guessCurrency(text: string): string {
    const lowerText = text.toLowerCase();
    if (lowerText.includes("dolar") || lowerText.includes("usd") || lowerText.includes("$")) return "Dolar";
    if (lowerText.includes("euro") || lowerText.includes("eur") || lowerText.includes("€")) return "Euro";
    if (lowerText.includes("peso") || lowerText.includes("ars")) return "Peso";
    if (lowerText.includes("real") || lowerText.includes("brl") || lowerText.includes("r$")) return "Real";
    return "";
  }

  // Helper method to extract numbers from text
  private extractNumber(text: string, index: number): number {
    const numbers = text.match(/\d+[.,]\d+/g) || [];
    if (numbers.length > index) {
      return parseFloat(numbers[index].replace(",", "."));
    }
    return 0;
  }
}

export default CambioRegul;
