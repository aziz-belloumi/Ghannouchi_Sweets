using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sweets.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class OrderBoxSnapshot : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "BoxCapacity",
                table: "Orders",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BoxNameAr",
                table: "Orders",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BoxNameFr",
                table: "Orders",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            // Existing orders take the box as it is today, where it still exists.
            migrationBuilder.Sql("""
                UPDATE "Orders" AS o
                SET "BoxNameFr" = b."NameFr", "BoxNameAr" = b."NameAr", "BoxCapacity" = b."Capacity"
                FROM "boxes" AS b
                WHERE b."Id" = o."BoxId";
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BoxCapacity",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "BoxNameAr",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "BoxNameFr",
                table: "Orders");
        }
    }
}
