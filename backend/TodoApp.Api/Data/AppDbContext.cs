using Microsoft.EntityFrameworkCore;

namespace TodoApp.Api.Data;

/// <summary>
/// SQLite database context for todos.
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Todo> Todos => Set<Todo>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Todo>(entity =>
        {
            entity.ToTable("Todos");

            entity.Property(todo => todo.Title)
                .IsRequired()
                .HasMaxLength(Todo.TitleMaxLength);

            entity.Property(todo => todo.CreatedAt)
                .IsRequired();
        });
    }
}
