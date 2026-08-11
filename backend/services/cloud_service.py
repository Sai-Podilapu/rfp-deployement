import re
import requests

FALLBACK_PRICES = {
    "aws": {
        "t3.micro": 8.47, "t3.small": 16.94, "t3.medium": 33.87,
        "t3.large": 67.74, "t3.xlarge": 135.49, "t3.2xlarge": 270.98,
        "m5.large": 70.08, "m5.xlarge": 140.16, "m5.2xlarge": 280.32,
        "db.t3.micro": 15.33, "db.t3.small": 30.66, "db.t3.medium": 61.32,
        "db.t3.large": 122.64, "db.m5.large": 138.70, "db.m5.xlarge": 277.40,
        "lambda": 5.00, "s3": 23.00, "cloudfront": 15.00,
        "alb": 22.00, "nlb": 18.00, "api_gateway": 12.00,
        "sagemaker": 180.00, "eks": 73.00, "ecs": 0.00,
        "elasticache.t3.micro": 25.00, "elasticache.t3.small": 50.00,
        "dynamodb": 25.00, "route53": 10.00, "waf": 15.00,
        "secrets_manager": 8.00, "cloudwatch": 20.00,
        "default": 50.00
    },
    "azure": {
        "B1": 13.14, "B2": 26.28, "B3": 52.56,
        "P1v3": 138.70, "P2v3": 277.40, "P3v3": 554.80,
        "S1": 73.00, "S2": 146.00, "S3": 292.00,
        "GP_Gen5_2": 186.43, "GP_Gen5_4": 372.85, "GP_Gen5_8": 745.70,
        "BC_Gen5_2": 374.59, "BC_Gen5_4": 749.18,
        "LRS": 18.00, "GRS": 36.00, "ZRS": 22.00,
        "functions": 5.00, "cdn": 12.00,
        "api_management": 45.00, "app_gateway": 35.00,
        "cosmos_ru": 30.00, "redis_c1": 55.00,
        "aks": 73.00, "container_instances": 25.00,
        "cognitive_services": 20.00, "openai": 50.00,
        "key_vault": 8.00, "monitor": 15.00,
        "default": 60.00
    }
}

def get_fallback_price(provider: str, tier: str) -> float:
    provider_map = FALLBACK_PRICES.get(provider, {})
    if not provider_map:
        return 50.00
    if tier and tier in provider_map:
        return provider_map[tier]
    if tier:
        for key, value in provider_map.items():
            if key.lower() in tier.lower():
                return value
    return provider_map.get("default", 50.00)

def fetch_aws_price(service_name: str, tier: str) -> float:
    service_codes = {
        "Amazon EC2": {"code": "AmazonEC2", "filterKey": "instanceType", "filterVal": tier},
        "Amazon RDS": {"code": "AmazonRDS", "filterKey": "instanceType", "filterVal": tier},
        "Amazon S3": {"code": "AmazonS3", "filterKey": "storageClass", "filterVal": "General Purpose"},
        "AWS Lambda": {"code": "AWSLambda", "filterKey": "group", "filterVal": "AWS-Lambda-Requests"},
        "Amazon DynamoDB": {"code": "AmazonDynamoDB", "filterKey": "group", "filterVal": "DDB-ReadUnits"},
        "Amazon CloudFront": {"code": "AmazonCloudFront", "filterKey": "location", "filterVal": "US East"},
    }

    info = service_codes.get(service_name)
    if not info:
        return get_fallback_price("aws", tier)

    try:
        url = f"https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/{info['code']}/current/us-east-1/index.json"
        headers = {
            "Range": "bytes=0-2097152"
        }
        res = requests.get(url, headers=headers, timeout=10)
        if res.status_code not in (200, 206):
            return get_fallback_price("aws", tier)

        text = res.text
        if tier and tier in text:
            escaped_tier = re.escape(tier)
            pattern = re.compile(rf'{escaped_tier}.*?"USD"\s*:\s*"([\d.]+)"', re.DOTALL)
            match = pattern.search(text[:500000])
            if match:
                price = float(match.group(1))
                if 0 < price < 100:
                    return round(price * 730, 2)

        return get_fallback_price("aws", tier)
    except Exception as e:
        print(f"[AWS Pricing API failed for {service_name}/{tier}]: {str(e)}")
        return get_fallback_price("aws", tier)

def fetch_azure_price(service_id: str, tier: str) -> float:
    mapping = {
        "azure_vm": {"serviceName": "Virtual Machines", "armSkuName": "Standard_" + str(tier).replace(" ", "_")},
        "azure_app_service": {"serviceName": "Azure App Service", "skuName": tier},
        "azure_functions": {"serviceName": "Azure Functions", "skuName": tier},
        "azure_aks": {"serviceName": "Container Service"},
        "azure_sql": {"serviceName": "SQL Database", "skuName": tier},
        "azure_cosmosdb": {"serviceName": "Cosmos DB"},
        "azure_blob": {"serviceName": "Storage"},
        "azure_cdn": {"serviceName": "Content Delivery Network"},
        "azure_apim": {"serviceName": "API Management"},
        "azure_openai": {"serviceName": "Cognitive Services"},
        "azure_keyvault": {"serviceName": "Key Vault"},
        "azure_adb2c": {"serviceName": "Active Directory B2C"},
        "azure_monitor": {"serviceName": "Log Analytics"},
    }

    map_info = mapping.get(service_id)
    service_name = map_info["serviceName"] if map_info else service_id

    try:
        filt = f"serviceName eq '{service_name}' and priceType eq 'Consumption' and currencyCode eq 'USD'"
        url = f"https://prices.azure.com/api/retail/prices?$filter={requests.utils.quote(filt)}"
        
        res = requests.get(url, timeout=10)
        if res.status_code != 200:
            return get_fallback_price("azure", tier)

        data = res.json()
        items = data.get("Items", [])
        if not items:
            return get_fallback_price("azure", tier)

        # Try to match tier
        for item in items:
            sku = (item.get("skuName") or "").lower()
            if tier and tier.lower() in sku:
                price = item.get("retailPrice") or 0.0
                unit = (item.get("unitOfMeasure") or "").lower()
                if "hour" in unit:
                    return round(price * 730, 2)
                else:
                    return round(price, 2)

        # Use first available price
        first_item = items[0]
        price = first_item.get("retailPrice") or 0.0
        unit = (first_item.get("unitOfMeasure") or "").lower()
        if "hour" in unit:
            return round(price * 730, 2)
        else:
            return round(price, 2)
    except Exception as e:
        print(f"[Azure Pricing API failed for {service_id}/{tier}]: {str(e)}")
        return get_fallback_price("azure", tier)
