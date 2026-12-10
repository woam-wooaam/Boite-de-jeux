# Caddy avec le module DuckDNS : certificat Let's Encrypt par défi DNS (aucun besoin des ports 80/443)
FROM caddy:2-builder AS builder
RUN xcaddy build --with github.com/caddy-dns/duckdns
FROM caddy:2
COPY --from=builder /usr/bin/caddy /usr/bin/caddy
