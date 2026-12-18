// Fills the database with the starter catalogue (categories, subcategories
// and products). Safe to run many times: existing documents are left as they
// are, only missing ones are created.
//
//   pnpm seed
//
import "dotenv/config";
import path from "node:path";
import mongoose from "mongoose";

import connectDB from "../db/index.js";
import Category from "../models/category.model.js";
import Subcategory from "../models/subcategory.model.js";
import Product from "../models/product.model.js";
import { slugify } from "../utils/slugify.js";

if (
  process.env.NODE_ENV === "production" &&
  !process.argv.includes("--force")
) {
  console.error("Refusing to seed in production. Use --force to override.");
  process.exit(1);
}

// Images live in the frontend's public/image folder, so they are stored as
// relative URLs. Replace them later with real uploads from the admin API.
const CATALOGUE = [
  {
    category: "Grain",
    categoryGu: "અનાજ",
    subcategories: [
      {
        name: "Rice",
        nameGu: "ચોખા",
        products: [
          {
            name: "Premium Basmati Rice",
            nameGu: "પ્રીમિયમ બાસમતી ચોખા",
            description:
              "Long-grain basmati rice, aromatic and perfect for special occasions.",
            descriptionGu:
              "લાંબા દાણાના સુગંધિત બાસમતી ચોખા, ખાસ પ્રસંગો માટે ઉત્તમ.",
            price: 1200,
            unit: "50kg bag",
            unitGu: "50 કિગ્રા થેલી",
            weight: 50,
            image: "basmati.jpg",
            featured: true,
          },
        ],
      },
      {
        name: "Wheat",
        nameGu: "ઘઉં",
        products: [
          {
            name: "Wheat Grains",
            nameGu: "ઘઉંના દાણા",
            description:
              "High-quality wheat grains suitable for chapati and baking.",
            descriptionGu:
              "રોટલી અને બેકિંગ માટે ઉત્તમ ગુણવત્તાના ઘઉંના દાણા.",
            price: 850,
            unit: "50kg bag",
            unitGu: "50 કિગ્રા થેલી",
            weight: 50,
            image: "Wheat.jpg",
            featured: true,
          },
        ],
      },
    ],
  },
  {
    category: "Seed",
    categoryGu: "બિયારણ",
    subcategories: [
      {
        name: "Oilseeds",
        nameGu: "તેલીબિયાં",
        products: [
          {
            name: "Yellow Mustard Seeds",
            nameGu: "પીળી રાઈના બીજ",
            description:
              "Pure yellow mustard seeds, ideal for pickles and tempering.",
            descriptionGu:
              "અથાણાં અને વઘાર માટે શુદ્ધ પીળી રાઈના બીજ.",
            price: 450,
            unit: "25kg bag",
            unitGu: "25 કિગ્રા થેલી",
            weight: 25,
            image: "offer3.jpg",
          },
          {
            name: "Black Sesame Seeds",
            nameGu: "કાળા તલના બીજ",
            description:
              "High-quality black sesame seeds rich in flavor and nutrition.",
            descriptionGu:
              "સ્વાદ અને પોષણથી ભરપૂર ઉત્તમ ગુણવત્તાના કાળા તલ.",
            price: 700,
            unit: "10kg bag",
            unitGu: "10 કિગ્રા થેલી",
            weight: 10,
            image: "tal.jpg",
          },
        ],
      },
      {
        name: "Groundnut",
        nameGu: "મગફળી",
        products: [
          {
            name: "Hybrid Groundnut Seeds",
            nameGu: "હાઇબ્રિડ મગફળીના બીજ",
            description: "Fresh hybrid groundnut seeds for a strong harvest.",
            descriptionGu: "મજબૂત પાક માટે તાજા હાઇબ્રિડ મગફળીના બીજ.",
            price: 249,
            unit: "pack",
            unitGu: "પેક",
            weight: 1,
            image: "Ground-nuts.jpg",
            featured: true,
          },
        ],
      },
      {
        name: "Wheat Seeds",
        nameGu: "ઘઉંનું બિયારણ",
        products: [
          {
            name: "Premium Wheat Seeds",
            nameGu: "પ્રીમિયમ ઘઉંનું બિયારણ",
            description: "Quality wheat seeds for farmers.",
            descriptionGu: "ખેડૂતો માટે ઉત્તમ ગુણવત્તાનું ઘઉંનું બિયારણ.",
            price: 179,
            unit: "kg",
            unitGu: "કિગ્રા",
            weight: 1,
            image: "Wheat.jpg",
          },
        ],
      },
    ],
  },
  {
    category: "Pulse",
    categoryGu: "કઠોળ",
    subcategories: [
      {
        name: "Soybean",
        nameGu: "સોયાબીન",
        products: [
          {
            name: "Soybean",
            nameGu: "સોયાબીન",
            description: "Protein-rich soybeans for all your healthy meal needs.",
            descriptionGu: "તમારી આરોગ્યપ્રદ જરૂરિયાતો માટે પ્રોટીનયુક્ત સોયાબીન.",
            price: 600,
            unit: "40kg bag",
            unitGu: "40 કિગ્રા થેલી",
            weight: 40,
            image: "soyabeen.jpg",
          },
        ],
      },
    ],
  },
  {
    category: "Fertilizer",
    categoryGu: "ખાતર",
    subcategories: [
      {
        name: "Organic",
        nameGu: "સજીવ (ઓર્ગેનિક)",
        products: [
          {
            name: "Organic Fertilizer",
            nameGu: "સજીવ ખાતર",
            description: "Organic fertilizer for healthy soil.",
            descriptionGu: "સ્વસ્થ જમીન અને સારા ઉત્પાદન માટે સજીવ ખાતર.",
            price: 299,
            unit: "bag",
            unitGu: "થેલી",
            weight: 5,
            image: "organic-fertilizer.jpg",
            featured: true,
          },
        ],
      },
      {
        name: "Combos",
        nameGu: "કોમ્બો પેક",
        products: [
          {
            name: "Crop Care Combo",
            nameGu: "પાક સંભાળ કોમ્બો",
            description: "Crop care combo for your farming needs.",
            descriptionGu: "તમારી ખેતીની જરૂરિયાતો માટે સંપૂર્ણ પાક સંભાળ કોમ્બો.",
            price: 399,
            unit: "kit",
            unitGu: "કિટ",
            weight: 3,
            image: "offer2.jpg",
            featured: true,
          },
        ],
      },
    ],
  },
];

// Sample values. Adjust stock, GST and batch details in the admin panel.
const DEFAULTS = {
  stock: 100,
  lowStockLimit: 10,
  gstPercentage: 5,
};

const findOrCreate = async (Model, slug, data, guPatch = {}) => {
  const existing = await Model.findOne({ Slug: slug });
  if (existing) {
    const patch = {};
    for (const [key, val] of Object.entries(guPatch)) {
      if (val && !existing[key]) patch[key] = val;
    }
    if (Object.keys(patch).length > 0) {
      await Model.updateOne({ _id: existing._id }, { $set: patch });
    }
    return { doc: existing, created: false };
  }

  const doc = await Model.create({ ...data, ...guPatch, Slug: slug });
  return { doc, created: true };
};

const run = async () => {
  const counts = { created: 0, existing: 0 };
  const track = ({ created }) => {
    counts[created ? "created" : "existing"] += 1;
  };

  await connectDB();

  for (const group of CATALOGUE) {
    const category = await findOrCreate(
      Category,
      slugify(group.category),
      { Name: group.category },
      { Name_gu: group.categoryGu }
    );
    track(category);

    for (const sub of group.subcategories) {
      const subcategory = await findOrCreate(
        Subcategory,
        slugify(`${group.category}-${sub.name}`),
        { Name: sub.name, Category_id: category.doc._id },
        { Name_gu: sub.nameGu }
      );
      track(subcategory);

      for (const item of sub.products) {
        const slug = slugify(item.name);

        const product = await findOrCreate(
          Product,
          slug,
          {
            Subcategory_id: subcategory.doc._id,
            Name: item.name,
            Description: item.description,
            Price: item.price,
            Stock: DEFAULTS.stock,
            Unit: item.unit,
            Weight: item.weight,
            gstPercentage: DEFAULTS.gstPercentage,
            lowStockLimit: DEFAULTS.lowStockLimit,
            batchNumber: `SGA-${slug.toUpperCase()}-001`,
            isFeatured: Boolean(item.featured),
            isActive: true,
            Images: [
              {
                url: `/image/${item.image}`,
                public_id: `local/${path.parse(item.image).name}`,
              },
            ],
          },
          {
            Name_gu: item.nameGu,
            Description_gu: item.descriptionGu,
            Unit_gu: item.unitGu,
          }
        );
        track(product);
      }
    }
  }

  console.log(
    `Seed finished: ${counts.created} created, ${counts.existing} already existed.`
  );
};

run()
  .catch((error) => {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());