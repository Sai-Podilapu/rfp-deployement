export interface CatalogTier {
  name: string;
  price_per_month: number;
}

export interface CatalogService {
  id: string;
  service_name: string;
  category: 'Compute' | 'Database' | 'Storage' | 'Network' | 'AI/ML' | 'Security' | 'DevOps';
  purpose: string;
  recommended_tier: string;
  quantity: number;
  unit: string;
  adjustable: boolean;
  min: number;
  max: number;
  pricing_url: string;
  default_tier: string;
  tiers: CatalogTier[];
}

export interface ServiceCatalog {
  aws: CatalogService[];
  azure: CatalogService[];
}

export const SERVICE_CATALOG: ServiceCatalog = {
  aws: [
    {
      id: "aws_ec2",
      service_name: "Amazon EC2",
      category: "Compute",
      purpose: "Application server hosting",
      recommended_tier: "t3.medium",
      quantity: 2,
      unit: "instances",
      adjustable: true,
      min: 1,
      max: 20,
      pricing_url: "https://aws.amazon.com/ec2/pricing/",
      default_tier: "t3.medium",
      tiers: [
        { name: "t3.micro", price_per_month: 8.00 },
        { name: "t3.small", price_per_month: 15.00 },
        { name: "t3.medium", price_per_month: 30.37 },
        { name: "t3.large", price_per_month: 60.74 }
      ]
    },
    {
      id: "aws_lambda",
      service_name: "AWS Lambda",
      category: "Compute",
      purpose: "Serverless backend execution",
      recommended_tier: "1M executions",
      quantity: 5,
      unit: "million executions",
      adjustable: true,
      min: 1,
      max: 100,
      pricing_url: "https://aws.amazon.com/lambda/pricing/",
      default_tier: "1M executions",
      tiers: [
        { name: "1M executions", price_per_month: 0.20 },
        { name: "10M executions", price_per_month: 2.00 },
        { name: "50M executions", price_per_month: 10.00 }
      ]
    },
    {
      id: "aws_ecs",
      service_name: "Amazon ECS",
      category: "Compute",
      purpose: "Container orchestration",
      recommended_tier: "Fargate 2vCPU 4GB",
      quantity: 2,
      unit: "tasks",
      adjustable: true,
      min: 1,
      max: 50,
      pricing_url: "https://aws.amazon.com/ecs/pricing/",
      default_tier: "Fargate 2vCPU 4GB",
      tiers: [
        { name: "Fargate 0.5vCPU 1GB", price_per_month: 15.00 },
        { name: "Fargate 1vCPU 2GB", price_per_month: 30.00 },
        { name: "Fargate 2vCPU 4GB", price_per_month: 60.00 }
      ]
    },
    {
      id: "aws_eks",
      service_name: "Amazon EKS",
      category: "Compute",
      purpose: "Managed Kubernetes service",
      recommended_tier: "Standard Cluster",
      quantity: 1,
      unit: "cluster",
      adjustable: false,
      min: 1,
      max: 5,
      pricing_url: "https://aws.amazon.com/eks/pricing/",
      default_tier: "Standard Cluster",
      tiers: [
        { name: "Standard Cluster", price_per_month: 73.00 }
      ]
    },
    {
      id: "aws_rds",
      service_name: "Amazon RDS",
      category: "Database",
      purpose: "Relational database service",
      recommended_tier: "db.t3.medium",
      quantity: 1,
      unit: "instance",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://aws.amazon.com/rds/pricing/",
      default_tier: "db.t3.medium",
      tiers: [
        { name: "db.t3.micro", price_per_month: 18.00 },
        { name: "db.t3.small", price_per_month: 36.00 },
        { name: "db.t3.medium", price_per_month: 72.00 },
        { name: "db.t3.large", price_per_month: 144.00 }
      ]
    },
    {
      id: "aws_dynamodb",
      service_name: "Amazon DynamoDB",
      category: "Database",
      purpose: "NoSQL document database",
      recommended_tier: "Standard 25GB",
      quantity: 1,
      unit: "table",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://aws.amazon.com/dynamodb/pricing/",
      default_tier: "Standard 25GB",
      tiers: [
        { name: "Standard 25GB", price_per_month: 9.00 },
        { name: "Standard 100GB", price_per_month: 30.00 }
      ]
    },
    {
      id: "aws_s3",
      service_name: "Amazon S3",
      category: "Storage",
      purpose: "Object storage for assets",
      recommended_tier: "Standard 1TB",
      quantity: 1,
      unit: "TB",
      adjustable: true,
      min: 1,
      max: 100,
      pricing_url: "https://aws.amazon.com/s3/pricing/",
      default_tier: "Standard 1TB",
      tiers: [
        { name: "Standard 100GB", price_per_month: 2.30 },
        { name: "Standard 1TB", price_per_month: 23.00 },
        { name: "Standard 5TB", price_per_month: 115.00 }
      ]
    },
    {
      id: "aws_cloudfront",
      service_name: "Amazon CloudFront",
      category: "Network",
      purpose: "Content delivery network",
      recommended_tier: "1TB transfer",
      quantity: 1,
      unit: "TB",
      adjustable: true,
      min: 1,
      max: 50,
      pricing_url: "https://aws.amazon.com/cloudfront/pricing/",
      default_tier: "1TB transfer",
      tiers: [
        { name: "100GB transfer", price_per_month: 8.50 },
        { name: "1TB transfer", price_per_month: 85.00 }
      ]
    },
    {
      id: "aws_api_gateway",
      service_name: "Amazon API Gateway",
      category: "Network",
      purpose: "API gateway hosting",
      recommended_tier: "1M requests",
      quantity: 10,
      unit: "million requests",
      adjustable: true,
      min: 1,
      max: 500,
      pricing_url: "https://aws.amazon.com/api-gateway/pricing/",
      default_tier: "1M requests",
      tiers: [
        { name: "1M requests", price_per_month: 3.50 },
        { name: "10M requests", price_per_month: 35.00 }
      ]
    },
    {
      id: "aws_alb",
      service_name: "Application Load Balancer",
      category: "Network",
      purpose: "Load balancing for traffic",
      recommended_tier: "1 ALB",
      quantity: 1,
      unit: "ALB",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://aws.amazon.com/elasticloadbalancing/pricing/",
      default_tier: "1 ALB",
      tiers: [
        { name: "1 ALB", price_per_month: 22.50 }
      ]
    },
    {
      id: "aws_sagemaker",
      service_name: "Amazon SageMaker",
      category: "AI/ML",
      purpose: "Machine learning platform",
      recommended_tier: "ml.t3.medium",
      quantity: 1,
      unit: "instance",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://aws.amazon.com/sagemaker/pricing/",
      default_tier: "ml.t3.medium",
      tiers: [
        { name: "ml.t3.medium", price_per_month: 36.50 },
        { name: "ml.m5.large", price_per_month: 84.00 },
        { name: "ml.p3.2xlarge", price_per_month: 730.00 }
      ]
    },
    {
      id: "aws_bedrock",
      service_name: "Amazon Bedrock",
      category: "AI/ML",
      purpose: "Generative AI model endpoints",
      recommended_tier: "1M tokens",
      quantity: 2,
      unit: "million tokens",
      adjustable: true,
      min: 1,
      max: 100,
      pricing_url: "https://aws.amazon.com/bedrock/pricing/",
      default_tier: "1M tokens",
      tiers: [
        { name: "1M tokens", price_per_month: 15.00 },
        { name: "10M tokens", price_per_month: 150.00 }
      ]
    },
    {
      id: "aws_waf",
      service_name: "AWS WAF",
      category: "Security",
      purpose: "Web application firewall",
      recommended_tier: "Basic Ruleset",
      quantity: 1,
      unit: "firewall",
      adjustable: true,
      min: 1,
      max: 5,
      pricing_url: "https://aws.amazon.com/waf/pricing/",
      default_tier: "Basic Ruleset",
      tiers: [
        { name: "Basic Ruleset", price_per_month: 10.00 },
        { name: "Advanced Ruleset", price_per_month: 30.00 }
      ]
    },
    {
      id: "aws_secrets_manager",
      service_name: "AWS Secrets Manager",
      category: "Security",
      purpose: "Secrets and key storage",
      recommended_tier: "10 secrets",
      quantity: 1,
      unit: "pack",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://aws.amazon.com/secrets-manager/pricing/",
      default_tier: "10 secrets",
      tiers: [
        { name: "10 secrets", price_per_month: 4.00 }
      ]
    },
    {
      id: "aws_cognito",
      service_name: "Amazon Cognito",
      category: "Security",
      purpose: "User authentication & IAM",
      recommended_tier: "50k MAU",
      quantity: 1,
      unit: "pack",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://aws.amazon.com/cognito/pricing/",
      default_tier: "50k MAU",
      tiers: [
        { name: "50k MAU", price_per_month: 0.00 },
        { name: "100k MAU", price_per_month: 50.00 }
      ]
    },
    {
      id: "aws_cloudwatch",
      service_name: "Amazon CloudWatch",
      category: "DevOps",
      purpose: "Observability and logging",
      recommended_tier: "Standard Metrics",
      quantity: 1,
      unit: "dashboard",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://aws.amazon.com/cloudwatch/pricing/",
      default_tier: "Standard Metrics",
      tiers: [
        { name: "Standard Metrics", price_per_month: 10.00 }
      ]
    }
  ],
  azure: [
    {
      id: "azure_app_service",
      service_name: "Azure App Service",
      category: "Compute",
      purpose: "Application server hosting",
      recommended_tier: "P1v3",
      quantity: 1,
      unit: "instances",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://azure.microsoft.com/pricing/details/app-service/",
      default_tier: "P1v3",
      tiers: [
        { name: "F1 (Free)", price_per_month: 0.00 },
        { name: "B1 (Basic)", price_per_month: 12.41 },
        { name: "S1 (Standard)", price_per_month: 73.00 },
        { name: "P1v3", price_per_month: 138.70 },
        { name: "P2v3", price_per_month: 277.40 }
      ]
    },
    {
      id: "azure_functions",
      service_name: "Azure Functions",
      category: "Compute",
      purpose: "Serverless backend execution",
      recommended_tier: "Premium EP1",
      quantity: 1,
      unit: "app plan",
      adjustable: true,
      min: 1,
      max: 20,
      pricing_url: "https://azure.microsoft.com/pricing/details/functions/",
      default_tier: "Premium EP1",
      tiers: [
        { name: "Consumption", price_per_month: 0.20 },
        { name: "Premium EP1", price_per_month: 85.00 }
      ]
    },
    {
      id: "azure_aks",
      service_name: "Azure Kubernetes Service",
      category: "Compute",
      purpose: "Managed Kubernetes service",
      recommended_tier: "Standard Cluster",
      quantity: 1,
      unit: "cluster",
      adjustable: false,
      min: 1,
      max: 5,
      pricing_url: "https://azure.microsoft.com/pricing/details/kubernetes-service/",
      default_tier: "Standard Cluster",
      tiers: [
        { name: "Free Cluster", price_per_month: 0.00 },
        { name: "Standard Cluster", price_per_month: 73.00 }
      ]
    },
    {
      id: "azure_vm",
      service_name: "Azure Virtual Machines",
      category: "Compute",
      purpose: "Application server hosting",
      recommended_tier: "D2 v3",
      quantity: 2,
      unit: "instances",
      adjustable: true,
      min: 1,
      max: 20,
      pricing_url: "https://azure.microsoft.com/pricing/details/virtual-machines/",
      default_tier: "D2 v3",
      tiers: [
        { name: "B1s", price_per_month: 7.59 },
        { name: "B2s", price_per_month: 30.00 },
        { name: "D2 v3", price_per_month: 70.81 },
        { name: "D4 v3", price_per_month: 141.62 }
      ]
    },
    {
      id: "azure_sql",
      service_name: "Azure SQL Database",
      category: "Database",
      purpose: "Relational database service",
      recommended_tier: "S2",
      quantity: 1,
      unit: "instance",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://azure.microsoft.com/pricing/details/azure-sql-database/",
      default_tier: "S2",
      tiers: [
        { name: "Basic 5 DTU", price_per_month: 4.90 },
        { name: "S1 20 DTU", price_per_month: 30.00 },
        { name: "S2 50 DTU", price_per_month: 73.00 },
        { name: "S3 100 DTU", price_per_month: 146.00 }
      ]
    },
    {
      id: "azure_cosmosdb",
      service_name: "Azure Cosmos DB",
      category: "Database",
      purpose: "NoSQL document database",
      recommended_tier: "400 RU/s",
      quantity: 1,
      unit: "database",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://azure.microsoft.com/pricing/details/cosmos-db/",
      default_tier: "400 RU/s",
      tiers: [
        { name: "400 RU/s", price_per_month: 24.00 },
        { name: "1000 RU/s", price_per_month: 60.00 }
      ]
    },
    {
      id: "azure_blob",
      service_name: "Azure Blob Storage",
      category: "Storage",
      purpose: "Object storage for assets",
      recommended_tier: "Hot LRS 1TB",
      quantity: 1,
      unit: "TB",
      adjustable: true,
      min: 1,
      max: 100,
      pricing_url: "https://azure.microsoft.com/pricing/details/storage/",
      default_tier: "Hot LRS 1TB",
      tiers: [
        { name: "Hot LRS 100GB", price_per_month: 1.80 },
        { name: "Hot LRS 1TB", price_per_month: 18.00 },
        { name: "Hot LRS 5TB", price_per_month: 90.00 }
      ]
    },
    {
      id: "azure_cdn",
      service_name: "Azure CDN",
      category: "Network",
      purpose: "Content delivery network",
      recommended_tier: "Standard 1TB",
      quantity: 1,
      unit: "TB",
      adjustable: true,
      min: 1,
      max: 50,
      pricing_url: "https://azure.microsoft.com/pricing/details/cdn/",
      default_tier: "Standard 1TB",
      tiers: [
        { name: "Standard 100GB", price_per_month: 8.10 },
        { name: "Standard 1TB", price_per_month: 81.00 }
      ]
    },
    {
      id: "azure_apim",
      service_name: "Azure API Management",
      category: "Network",
      purpose: "API gateway hosting",
      recommended_tier: "Developer",
      quantity: 1,
      unit: "instance",
      adjustable: true,
      min: 1,
      max: 5,
      pricing_url: "https://azure.microsoft.com/pricing/details/api-management/",
      default_tier: "Developer",
      tiers: [
        { name: "Developer", price_per_month: 48.00 },
        { name: "Basic", price_per_month: 147.00 }
      ]
    },
    {
      id: "azure_openai",
      service_name: "Azure OpenAI",
      category: "AI/ML",
      purpose: "Generative AI model endpoints",
      recommended_tier: "GPT-4o 1M tokens",
      quantity: 2,
      unit: "million tokens",
      adjustable: true,
      min: 1,
      max: 100,
      pricing_url: "https://azure.microsoft.com/pricing/details/cognitive-services/",
      default_tier: "GPT-4o 1M tokens",
      tiers: [
        { name: "GPT-4o-mini 1M tokens", price_per_month: 2.50 },
        { name: "GPT-4o 1M tokens", price_per_month: 15.00 }
      ]
    },
    {
      id: "azure_keyvault",
      service_name: "Azure Key Vault",
      category: "Security",
      purpose: "Secrets and key storage",
      recommended_tier: "Standard",
      quantity: 1,
      unit: "vault",
      adjustable: true,
      min: 1,
      max: 5,
      pricing_url: "https://azure.microsoft.com/pricing/details/key-vault/",
      default_tier: "Standard",
      tiers: [
        { name: "Standard", price_per_month: 3.00 }
      ]
    },
    {
      id: "azure_adb2c",
      service_name: "Azure AD B2C",
      category: "Security",
      purpose: "User authentication & IAM",
      recommended_tier: "50k MAU",
      quantity: 1,
      unit: "pack",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://azure.microsoft.com/pricing/details/active-directory-ds/",
      default_tier: "50k MAU",
      tiers: [
        { name: "50k MAU", price_per_month: 0.00 },
        { name: "100k MAU", price_per_month: 55.00 }
      ]
    },
    {
      id: "azure_monitor",
      service_name: "Azure Monitor",
      category: "DevOps",
      purpose: "Observability and logging",
      recommended_tier: "Standard",
      quantity: 1,
      unit: "workspace",
      adjustable: true,
      min: 1,
      max: 10,
      pricing_url: "https://azure.microsoft.com/pricing/details/monitor/",
      default_tier: "Standard",
      tiers: [
        { name: "Standard", price_per_month: 15.00 }
      ]
    }
  ]
};
