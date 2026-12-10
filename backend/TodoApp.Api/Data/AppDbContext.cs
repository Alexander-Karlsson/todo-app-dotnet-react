using Microsoft.EntityFrameworkCore;

namespace TodoApp.Api.Data;

/// <summary>
/// SQLite database context. Todo entities will be added in a later milestone.
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
}
