import crypto from "node:crypto";

const metadata = {
  order_items: {
    tableName: "order_items",
    column: [
      {
        columnName: "id",
        dataType: "uuid",
        constraint: { primaryKey: true, unique: true, notNull: true },
      },
      {
        columnName: "order_id",
        dataType: "uuid",
        constraint: { primaryKey: false, unique: false, notNull: true },
      },
      {
        columnName: "product_id",
        dataType: "uuid",
        constraint: { primaryKey: false, unique: false, notNull: true },
      },
      {
        columnName: "quantity",
        dataType: "integer",
        constraint: { primaryKey: false, unique: false, notNull: true },
      },
    ],
    primaryKey: ["id"],
    foreignKeys: [
      {
        columns: ["order_id"],
        referencedTable: "orders",
        referencedColumns: ["id"],
      },
      {
        columns: ["product_id"],
        referencedTable: "products",
        referencedColumns: ["id"],
      },
    ],
  },
  users: {
    tableName: "users",
    column: [
      {
        columnName: "id",
        dataType: "uuid",
        constraint: { primaryKey: true, unique: true, notNull: true },
      },
      {
        columnName: "name",
        dataType: "varchar",
        constraint: { primaryKey: false, unique: false, notNull: true },
      },
    ],
    primaryKey: ["id"],
    foreignKeys: [],
  },
  products: {
    tableName: "products",
    column: [
      {
        columnName: "id",
        dataType: "uuid",
        constraint: { primaryKey: true, unique: true, notNull: true },
      },
      {
        columnName: "name",
        dataType: "varchar",
        constraint: { primaryKey: false, unique: false, notNull: true },
      },
    ],
    primaryKey: ["id"],
    foreignKeys: [],
  },
  orders: {
    tableName: "orders",
    column: [
      {
        columnName: "id",
        dataType: "uuid",
        constraint: { primaryKey: true, unique: true, notNull: true },
      },
      {
        columnName: "user_id",
        dataType: "uuid",
        constraint: { primaryKey: false, unique: false, notNull: false },
      },
      {
        columnName: "total",
        dataType: "integer",
        constraint: { primaryKey: false, unique: false, notNull: true },
      },
    ],
    primaryKey: ["id"],
    foreignKeys: [
      {
        columns: ["user_id"],
        referencedTable: "users",
        referencedColumns: ["id"],
      },
    ],
  },
};

// const column = table.primaryKey.map(
//   (col) => table.column.find((colName) => colName.columnName === col)?.dataType,
// );

const ordered = ["users", "products", "orders", "order_items"];
const rowCount = 3;
const dataTypMetaData = ordered.reduce((acc, tableName) => {
  const table = metadata[tableName];

  acc[tableName] = {};

  table.primaryKey.forEach((pk) => {
    const column = table.column.find((col) => col.columnName === pk);

    acc[tableName][pk] = column.dataType;
  });

  return acc;
}, {});

// console.dir(dataTypMetaData, { depth: null });

const generatedPkey = ordered.reduce((acc, tableName) => {
  const table = dataTypMetaData[tableName];

  acc[tableName] = {};

  for (const [columnName, dataType] of Object.entries(table)) {
    if (dataType === "uuid") {
      acc[tableName][columnName] = Array.from({ length: rowCount }, () =>
        crypto.randomUUID(),
      );
    }
  }

  return acc;
}, {});

const findFK = ordered.reduce((acc, tableName) => {
  const table = metadata[tableName];

  acc[tableName] = [];

  table.foreignKeys.forEach((item) => {
    acc[tableName].push({
      columnName: item.columns[0],
      referencedTable: item.referencedTable,
      referencedColumn: item.referencedColumns,
    });
  });

  return acc;
}, {});
// console.log(dataTypMetaData);

// console.log(Object.entries(dataTypMetaData));

const getPkeyforFkey = ordered.reduce((acc, tableName) => {
  const table = findFK[tableName];

  acc[tableName] = {};

  table.forEach((item) => {
    const sourceIds =
      generatedPkey[item.referencedTable][item.referencedColumn[0]];

    acc[tableName][item.columnName] = Array.from(
      { length: rowCount },
      () => sourceIds[Math.floor(Math.random() * sourceIds.length)],
    );
  });
  return acc;
}, {});

const generatedData = ordered.reduce((acc, tableName) => {
  acc[tableName] = {
    ...generatedPkey[tableName],
    ...getPkeyforFkey[tableName],
  };

  return acc;
}, {});
// console.log(generatedPkey);
// console.log(getPkeyforFkey);
// console.log(generatedData);

const dataFromAi = {
  success: true,
  data: {
    tables: [
      {
        tableName: "users",
        previewData: [
          {
            name: "Alice",
          },
          {
            name: "Bob",
          },
          {
            name: "Charlie",
          },
        ],
      },
      {
        tableName: "products",
        previewData: [
          {
            name: "Laptop",
          },
          {
            name: "Smartphone",
          },
          {
            name: "Headphones",
          },
        ],
      },
      {
        tableName: "orders",
        previewData: [
          {
            total: 150,
          },
          {
            total: 300,
          },
          {
            total: 450,
          },
        ],
      },
      {
        tableName: "order_items",
        previewData: [
          {
            quantity: 2,
          },
          {
            quantity: 5,
          },
          {
            quantity: 1,
          },
        ],
      },
    ],
  },
};

const finalData = dataFromAi.data.tables.map((item) => {
  const metaData = generatedData[item.tableName];

  const row = item.previewData.map((row, index) => {
    const merged = {};
    Object.entries(metaData).forEach(([key, value]) => {
      merged[key] = value[index];
    });
    Object.assign(merged, row);
    return merged;
  });

  return {
    tableName: item.tableName,
    rows: row,
  };
});

// console.dir(finalData, { depth: null });

const metaDataForInsert = finalData.map((table) => {
  const metaData = metadata[table.tableName];
  const tableName = table.tableName;
  const columns = Object.keys(table.rows[0]);
  const columnString = `(${columns.join(", ")})`;
  const values = table.rows.map((row) => {
    const value = Object.entries(row).map(([key, value]) => {
      const columnData = metaData.column.find((col) => col.columnName === key);

      let sqlValue;

      if (columnData.dataType === "integer") {
        sqlValue = Number(value);
      } else {
        sqlValue = `'${value}'`;
      }

      return sqlValue;
    });

    return value;
  });

  return {
    tableName,
    column: columnString,
    values,
  };
});

console.dir(metaDataForInsert, { depth: null });
