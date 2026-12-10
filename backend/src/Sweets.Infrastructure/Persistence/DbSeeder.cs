using Microsoft.AspNetCore.Identity;
using Sweets.Infrastructure.Identity;

namespace Sweets.Infrastructure.Persistence;

public static class DbSeeder
{
    public static async Task SeedAsync(UserManager<ApplicationUser> userManager, RoleManager<IdentityRole> roleManager, string? adminPassword)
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
            // No password configured (production without Seed:AdminPassword): create no admin.
            if (string.IsNullOrWhiteSpace(adminPassword))
                return;

            var newAdmin = new ApplicationUser
            {
                UserName = adminEmail,
                Email = adminEmail,
                FullName = "System Admin",
                EmailConfirmed = true
            };

            // Password from configuration (see Program.cs).
            var created = await userManager.CreateAsync(newAdmin, adminPassword);
            if (!created.Succeeded)
                throw new InvalidOperationException("Could not create the admin account: " +
                    string.Join(" ", created.Errors.Select(e => e.Description)));

            // Assign the Admin role to the user
            await userManager.AddToRoleAsync(newAdmin, adminRole);
        }
    }
}