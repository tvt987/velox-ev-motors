# syntax=docker/dockerfile:1.7

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Velox.Dealership.sln ./
COPY src/Velox.Domain/Velox.Domain.csproj src/Velox.Domain/
COPY src/Velox.DealershipApi/Velox.DealershipApi.csproj src/Velox.DealershipApi/
RUN dotnet restore src/Velox.DealershipApi/Velox.DealershipApi.csproj

COPY src/ ./src/
RUN dotnet publish src/Velox.DealershipApi/Velox.DealershipApi.csproj \
    -c Release \
    -o /app/publish \
    --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_EnableDiagnostics=0

COPY --from=build /app/publish ./

USER $APP_UID
EXPOSE 8080

HEALTHCHECK --interval=20s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/health || exit 1

ENTRYPOINT ["dotnet", "Velox.DealershipApi.dll"]
