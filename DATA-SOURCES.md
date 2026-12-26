# External services

TechWaWi runs on your server. Depending on the features you use, data is sent to these services. As the operator you have to follow their terms.

| Service | Purpose | What is sent |
|---|---|---|
| OpenStreetMap (tiles, Nominatim) | Maps, address search | Addresses, map section |
| Bright Sky (German Weather Service data) | Weather | Event location |
| UPCitemdb | Product data for barcodes | EAN/barcode |
| Anthropic API (only with your own key) | AI features such as product data and plan recognition | The content being processed |
| Your bank (FinTS) | Account matching | Credentials, to the bank |
| Your own mail server / login provider (OIDC) | E-mail, sign-in | As configured by you |

Map data © OpenStreetMap contributors. The usage policies of OSM and Nominatim limit the number of requests.
