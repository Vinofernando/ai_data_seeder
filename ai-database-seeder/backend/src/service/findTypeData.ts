import { parse } from "pgsql-ast-parser";

export async function createTypeMetaData(schema) {
  const table = parse(schema);
  const findTypeData = table.reduce((acc, curr) => {
    if (!acc[curr.name.name]) {
      acc[curr.name.name] = {
        tableName: curr.name.name,
        column: [],
        primaryKey: [],
        foreignKeys: [],
      };
    }

    curr.columns.forEach((col) => {
      const constraints = col.constraints ?? [];
      acc[curr.name.name].column.push({
        columnName: col.name.name,
        dataType: col.dataType.name,
        constraint: {
          primaryKey: constraints.some((cons) => cons.type === "primary key"),
          unique: constraints.some(
            (cons) => cons.type === "unique" || cons.type === "primary key",
          ),
          notNull: constraints.some(
            (cons) => cons.type === "not null" || cons.type === "primary key",
          ),
        },
      });
      col.constraints.forEach((cons) => {
        if (cons.type === "primary key") {
          acc[curr.name.name].primaryKey.push(col.name.name);
        }
        if (cons.type === "reference") {
          acc[curr.name.name].foreignKeys.push({
            columns: [col.name.name],
            referencedTable: cons.foreignTable.name,
            referencedColumns: [cons.foreignColumns[0].name],
          });
        }
      });
    });

    if (
      curr.constraints?.some((constraint) => constraint.type === "foreign key")
    ) {
      curr.constraints.forEach((col) => {
        acc[curr.name.name].foreignKeys.push({
          columns: [col.localColumns[0].name],
          referencedTable: col.foreignTable.name,
          referencedColumns: [col.foreignColumns[0].name],
        });
      });
    }
    return acc;
  }, {});
  return {
    message: "Type data created",
    data: findTypeData,
  };
}

export async function createTypeWPkeyAndFkey({ ordered, rowCount }) {
  const findTypeWPKeyFKey = ordered.reduce(
    (acc, tableName) => {
      const table = findTypeData[tableName];
      const pKey = table.primaryKey.map((name) => name);
      const fKey = table.foreignKeys.map((table) => table.columns[0]);

      acc.tables[tableName] = [];
      table.column.forEach((item) => {
        if (
          !pKey.includes(item.columnName) &&
          !fKey.includes(item.columnName)
        ) {
          acc.tables[tableName].push({
            columnName: item.columnName,
            dataType: item.dataType,
            constraint: {
              unique: item.constraint.unique,
              notNull: item.constraint.notNull,
            },
          });
        }
      });

      return acc;
    },
    {
      rowCount,
      tables: {},
    },
  );
  return {
    message: "Type data without pkey and fkey created",
    data: findTypeWPKeyFKey,
  };
}
