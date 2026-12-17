# API Atlas v2 suomeksi

## Kokeile ensin säähakua

1. Avaa `dist/index.html` selaimessa. Jos latasit erillisen `API-Atlas-v2.html`-tiedoston, se on sama sovellus. Voit avata sen suoraan.
2. Valitse oikeasta yläkulmasta **FI** ja kirjoita hakuun **sää**. Hakemisto löytää 51 kohdetta.
3. Paina **Ilman avainta + CORS**. Jäljelle jää 13 kohdetta, joille lähde ilmoittaa HTTPS- ja CORS-tuen sekä käytön ilman tunnistautumista.
4. Valitse esimerkiksi Open-Meteo ja FMI Open Data korttien oikean alakulman vertailukuvakkeilla. Paina **Vertaa**. Tarkista käyttöehdot palveluntarjoajalta ennen valintaa.
5. Valitse **Tallenna kaikki**. Avaa **Tallennetut** ja paina **Vie**. JSON sopii ohjelmille, CSV taulukkolaskentaan ja Markdown projektin muistiinpanoihin.

Pikanäppäin `/` vie hakukenttään. Escape tyhjentää haun tai sulkee avoimen ikkunan. Tallennukset ovat selainkohtaisia. Tallenna tärkeä lista myös tiedostoon.

## Paikallinen käyttö

Selainversio ja komentorivihaku toimivat ilman verkkoyhteyttä, kirjautumista tai erillistä API-avainta. Hakemistosta avattava ulkoinen palvelu voi vaatia tunnuksia tai maksun.

```bash
python3 atlas.py "sää" --auth none --https yes --cors yes --json
```

ZIP sisältää myös valinnaisen MCP-palvelimen. Se antaa agentille kaksi lukutoimintoa hakemistoon. Ohje on [projektin etusivulla](README.md#optional-local-mcp-server). Se ei asenna hakemistossa kuvattuja palvelimia.

## Mistä tiedot tulevat

Tämä on itsenäinen versio [public-apis-projektin hakemistosta](https://github.com/public-apis/public-apis/blob/aadbc8c1ca992dd853fe93dfb79d0eae3aad7552/README.md). Lähdeversio on päivätty 17.12.2026 UTC. Kuvaukset ovat lähdekielellä. Jokaisen kohteen tietosivulta pääsee alkuperäiseen lähderiviin. Tähän versioon yhdistettiin kolme päällekkäistä API-riviä ja siitä rajattiin pois 31 korkean riskin kohdetta.

Testit koskevat hakemistoa. Ulkoisten palvelujen saatavuutta, turvallisuutta ja hinnoittelua ei ole varmennettu.
