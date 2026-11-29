const menu = {
  Burgers: [
    ["B1001", "Classic Burger (Large)", 750, 0],
    ["B1002", "Classic Burger (Regular)", 1500, 15],
    ["B1003", "Turkey Burger", 1600, 0],
    ["B1004", "Chicken Burger (Large)", 1400, 0],
    ["B1005", "Chicken Burger (Regular)", 800, 20],
    ["B1006", "Cheese Burger (Large)", 1000, 0],
    ["B1007", "Cheese Burger (Regular)", 600, 0],
    ["B1008", "Bacon Burger", 650, 15],
    ["B1009", "Shawarma Burger", 800, 0],
    ["B1010", "Olive Burger", 1800, 0],
    ["B1012", "Double-Cheese Burger", 1250, 20],
    ["B1013", "Crispy Chicken Burger (Regular)", 1200, 0],
    ["B1014", "Crispy Chicken Burger (Large)", 1600, 10],
    ["B1015", "Paneer Burger", 900, 0],
  ],
  Submarines: [
    ["B1016", "Crispy Chicken Submarine (Large)", 2000, 0],
    ["B1017", "Crispy Chicken Submarine (Regular)", 1500, 0],
    ["B1018", "Chicken Submarine (Large)", 1800, 3],
    ["B1019", "Chicken Submarine (Regular)", 1400, 0],
    ["B1020", "Grinder Submarine", 2300, 0],
    ["B1021", "Cheese Submarine", 2200, 0],
    ["B1022", "Double Cheese n Chicken Submarine", 1900, 16],
    ["B1023", "Special Horgie Submarine", 2800, 0],
    ["B1024", "MOS Special Submarine", 3000, 0],
  ],
  Fries: [
    ["B1025", "Steak Fries (Large)", 1200, 0],
    ["B1026", "Steak Fries (Medium)", 600, 0],
    ["B1027", "French Fries (Large)", 800, 0],
    ["B1028", "French Fries (Medium)", 650, 0],
    ["B1029", "French Fries (Small)", 450, 0],
    ["B1030", "Sweet Potato Fries (Large)", 600, 0],
  ],
  Pasta: [
    ["B1031", "Chicken n Cheese Pasta", 1600, 15],
    ["B1032", "Chicken Penne Pasta", 1700, 0],
    ["B1033", "Ground Turkey Pasta Bake", 2900, 10],
    ["B1034", "Creamy Shrimp Pasta", 2000, 0],
    ["B1035", "Lemon Butter Pasta", 1950, 0],
    ["B1036", "Tagliatelle Pasta", 2400, 1],
    ["B1037", "Baked Ravioli", 2000, 1],
  ],
  Chicken: [
    ["B1038", "Fried Chicken (Small)", 1200, 0],
    ["B1039", "Fried Chicken (Regular)", 2300, 10],
    ["B1040", "Fried Chicken (Large)", 3100, 5],
    ["B1041", "Hot Wings (Large)", 2400, 0],
    ["B1042", "Devilled Chicken (Large)", 900, 0],
    ["B1043", "BBQ Chicken (Regular)", 2100, 0],
  ],
  Beverages: [
    ["B1044", "Pepsi (330ml)", 990, 5],
    ["B1045", "Coca-Cola (330ml)", 1230, 0],
    ["B1046", "Sprite (330ml)", 1500, 3],
    ["B1047", "Mirinda (330ml)", 850, 7],
  ],
};

const customers = [
  ["C1001", "John Doe", "123-456-7890"],
  ["C1002", "Jane Smith", "987-654-3210"],
  ["C1003", "Alice Johnson", "555-555-5555"],
  ["C1004", "Bob Anderson", "999-888-7777"],
  ["C1005", "Eva Williams", "111-222-3333"],
  ["C1006", "David Davis", "444-333-2222"],
  ["C1007", "Sophie Brown", "777-888-9999"],
  ["C1008", "Michael Miller", "666-555-4444"],
  ["C1009", "Olivia Taylor", "222-333-4444"],
  ["C1010", "William Wilson", "888-777-6666"],
  ["C1011", "Liam Martinez", "123-987-6543"],
  ["C1012", "Emma Garcia", "876-543-2109"],
  ["C1013", "Aiden Rodriguez", "333-222-1111"],
  ["C1014", "Oliver Smith", "555-444-3333"],
  ["C1015", "Isabella Johnson", "111-999-8888"],
  ["C1016", "Sophia Brown", "777-666-5555"],
  ["C1017", "Jackson Davis", "444-333-5555"],
  ["C1018", "Lucas Taylor", "222-444-6666"],
  ["C1019", "Lily Wilson", "888-777-3333"],
  ["C1020", "Henry Moore", "666-555-1111"],
];

export const CATEGORIES = Object.freeze(Object.keys(menu));

export function createDemoData() {
  return {
    products: CATEGORIES.flatMap((category) =>
      menu[category].map(([code, name, price, discountPercent]) => ({
        id: code,
        code,
        name,
        category,
        priceCents: price * 100,
        discountPercent,
      })),
    ),
    customers: customers.map(([id, name, phone]) => ({ id, name, phone })),
    orders: [],
  };
}
