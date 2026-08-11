const SERVICE_CATALOG = {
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
        { name: "t3.micro", price_per_month: 8.0 },
        { name: "t3.small", price_per_month: 15.0 },
        { name: "t3.medium", price_per_month: 30.37 },
        { name: "t3.large", price_per_month: 60.74 }
      ]
    }
  ],
  azure: []
};

module.exports = { SERVICE_CATALOG };
