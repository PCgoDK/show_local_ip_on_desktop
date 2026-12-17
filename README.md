# show_local_ip_on_desktop

En Cinnamon-desklet til Linux Mint, som viser både den lokale IPv4-adresse
og den offentlige WAN-IPv4-adresse direkte på skrivebordet.

## Funktioner

- Opdaterer den lokale adresse hvert 10. sekund. WAN-adressen hentes kun,
  når desklet'en starter, og når der opdateres manuelt.
- Viser adresserne som knapper med mørk baggrund, ligesom det refererede desklet.
- Klik på en adresse for at kopiere den til udklipsholderen.
- Klik på opdateringsikonet for at hente begge adresser igen.
- Hold musen over opdateringsikonet for at se tidspunktet for de seneste
  vellykkede lokale og WAN-opslag.
- Træk i teksten **Flyt** øverst for at flytte desklet'en på skrivebordet.
- Viser en statusbesked, hvis en adresse ikke kan hentes.

Den lokale adresse hentes med `ip -4 -o addr show scope global`. Den første
IPv4-adresse i resultatet vises. Ved flere netværkskort, VPN eller virtuelle
netværk er det derfor ikke nødvendigvis adressen på den primære forbindelse.

WAN-adressen hentes via HTTPS fra [myip.dk](https://myip.dk/da/api) med
IPv4. Det kræver internetadgang og sender en forespørgsel til tjenesten,
som kan se den offentlige IP-adresse. Adressen kan blive forældet, hvis
den ændrer sig, før du opdaterer manuelt. Desklet'en viser kun IPv4-adresser,
ikke IPv6.

## Krav

- Cinnamon-skrivebordsmiljøet, eksempelvis på Linux Mint Cinnamon.
- Kommandoen `ip` fra pakken `iproute2` (normalt allerede installeret).
- Kommandoen `curl` til HTTPS-opslaget af WAN-adressen.
- Internetadgang for opslag af WAN-adressen.

## Installation

Klon repositoryet, og kopiér desklet-mappen:

```sh
git clone https://github.com/PCgoDK/show_local_ip_on_desktop.git
cd show_local_ip_on_desktop
mkdir -p ~/.local/share/cinnamon/desklets
cp -R local-ip@pcgo ~/.local/share/cinnamon/desklets/
```

Højreklik derefter på skrivebordet, vælg **Tilføj desklets**, find
**Lokal og WAN IP-adresse**, og tilføj den. Træk i **Flyt** øverst for
at placere den.
Hvis den ikke vises på listen, log ud og ind igen, og prøv på ny.

Ved opdatering af en allerede installeret udgave: fjern først widgetten
fra skrivebordet, kopiér filerne igen, og log ud og ind for at genindlæse
koden, før widgetten tilføjes igen.

## Filer

- [desklet.js](local-ip@pcgo/desklet.js): visning og opdatering af adresserne.
- [stylesheet.css](local-ip@pcgo/stylesheet.css): knappernes udseende.
- [metadata.json](local-ip@pcgo/metadata.json): navn, UUID og Cinnamon-metadata.

## Afinstallation

Fjern widgetten fra skrivebordet. Slet derefter kun den installerede
mappe `~/.local/share/cinnamon/desklets/local-ip@pcgo`, hvis filerne
også skal fjernes.