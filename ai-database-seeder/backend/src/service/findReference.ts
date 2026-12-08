import { parse } from "pgsql-ast-parser";

export async function parseSchema(schemaSql: string) {
  const ast = parse(schemaSql);

  const invalidStatement = ast.find(
    (statement) => statement.type !== "create table",
  );
  if (invalidStatement) {
    throw new Error("SQL hanya boleh berisi CREATE TABLE");
  } else {
    const table = ast.reduce((acc, curr) => {
      if (!acc[curr.name.name]) {
        acc[curr.name.name] = {
          tableName: curr.name.name,
          foreignKeys: [],
        };
      }

      if (
        curr.columns?.some((column) =>
          column.constraints?.some(
            (constraint) => constraint.type === "reference",
          ),
        )
      ) {
        curr.columns
          .filter((item) =>
            item.constraints?.some(
              (constraint) => constraint.type === "reference",
            ),
          )
          .forEach((column) => {
            const reference = column.constraints.find(
              (constraint) => constraint.type === "reference",
            );

            const isNotNull = column.constraints?.some(
              (item) => item.type === "not null",
            );

            const nullable = !isNotNull;
            acc[curr.name.name].foreignKeys.push({
              column: column.name.name,
              referencedTable: reference.foreignTable.name,
              referencedColumn: reference.foreignColumns[0].name,
              nullable: nullable,
            });
          });
      }

      if (
        curr.constraints?.some(
          (constraint) => constraint.type === "foreign key",
        )
      ) {
        curr.constraints
          .filter((item) => item.type === "foreign key")
          .forEach((item) => {
            item.localColumns.forEach((localColumn, index) => {
              const column = curr.columns.find(
                (column) => column.name.name === localColumn.name,
              );

              if (!column) {
                throw new Error(`Column ${localColumn.name} not found`);
              }

              const isNotNull = column.constraints?.some(
                (constraint) => constraint.type === "not null",
              );
              const nullable = !isNotNull;
              acc[curr.name.name].foreignKeys.push({
                column: item.localColumns[index].name,
                referencedTable: item.foreignTable.name,
                referencedColumn: item.foreignColumns[index].name,
                nullable,
              });
            });
          });
      }
      return acc;
    }, {});

    const dependencies = Object.entries(table).reduce(
      (acc, [tableName, tableData]) => {
        acc[tableName] = tableData.foreignKeys.map((fk) => fk.referencedTable);

        return acc;
      },
      {},
    );
    return {
      message: "Table created",
      data: { table, dependencies },
    };
  }
}

export async function topologicalSort(dependencies) {
  const queue = [];

  const uniqueDepedencies = Object.entries(dependencies).reduce(
    (acc, [table, deps]) => {
      acc[table] = [...new Set(deps)];
      return acc;
    },
    {},
  );

  const inDegree = Object.entries(uniqueDepedencies).reduce(
    (acc, [table, deps]) => {
      acc[table] = deps.length;
      return acc;
    },
    {},
  );
  Object.entries(uniqueDepedencies).forEach((item) => {
    if (item[1].length === 0) {
      queue.push(item[0]);
    }
  });

  const result = [];

  while (queue.length > 0) {
    const current = queue.shift();

    Object.entries(uniqueDepedencies).forEach(([table, deps]) => {
      if (deps.includes(current)) {
        inDegree[table] -= 1;

        if (inDegree[table] === 0) {
          queue.push(table);
        }
      }
    });
    result.push(current);
  }

  if (result.length !== Object.keys(dependencies).length) {
    throw new Error("Circular depedency detected");
  }

  return {
    message: "Urutan berhasil di buat",
    data: result,
  };
}
