const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const products = [
  { slug: 'ebook', name: 'E-book', description: 'Um guia digital para aprender no seu ritmo.', priceCents: 2990 },
  { slug: 'curso', name: 'Curso digital', description: 'Aulas online para desenvolver novas habilidades.', priceCents: 9990 },
  { slug: 'planilha-premium', name: 'Planilha premium', description: 'Uma planilha para organizar seus projetos.', priceCents: 4990 },
];

async function main() {
  for (const product of products) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: product,
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
