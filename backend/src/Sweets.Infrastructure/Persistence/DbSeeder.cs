using Microsoft.AspNetCore.Identity;
using Sweets.Infrastructure.Identity;

namespace Sweets.Infrastructure.Persistence;

public static class DbSeeder
{
    public static async Task SeedAsync(UserManager<ApplicationUser> userManager, RoleManager<IdentityRole> roleManager)
    {
        // 1. Create the Admin role if it doesn't exist
        var adminRole = "Admin";
        if (!await roleManager.RoleExistsAsync(adminRole))
        {
            await roleManager.CreateAsync(new IdentityRole(adminRole));
        }

        // 2. Create the Admin user if it doesn't exist
        var adminEmail = "admin@sweets.com";
        var adminUser = await userManager.FindByEmailAsync(adminEmail);

        if (adminUser == null)
        {
            var newAdmin = new ApplicationUser
            {
                UserName = adminEmail,
                Email = adminEmail,
                FullName = "System Admin",
                EmailConfirmed = true
            };

            // We use a strong default password here
            await userManager.CreateAsync(newAdmin, "Admin123!");

            // Assign the Admin role to the user
            await userManager.AddToRoleAsync(newAdmin, adminRole);
        }
    }
}